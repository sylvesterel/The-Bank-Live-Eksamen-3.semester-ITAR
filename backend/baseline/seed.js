import { readFile } from 'node:fs/promises';
import { applyImport } from '../src/artists/import/applyImport.js';
import { previewImport } from '../src/artists/import/planImport.js';
import { getPool, query, withTransaction } from '../src/db/pool.js';
import * as employees from '../src/repositories/employees.js';
import * as imports from '../src/repositories/imports.js';
import * as settings from '../src/repositories/settings.js';
import { approveStep } from '../src/rounds/roundActions.service.js';
import { current } from '../src/rounds/rounds.service.js';
import { approve } from '../src/shows/changes.service.js';
import { send } from '../src/shows/checkups.service.js';
import { replace } from '../src/shows/freelancers.service.js';
import { applyShowImport } from '../src/shows/import/applyShowImport.js';
import { previewShowImport } from '../src/shows/import/planShowImport.js';
import { answer } from '../src/staffing/answers.service.js';
import * as staffing from '../src/staffing/staffing.service.js';

// The showcase's starting point (make baseline): last week's round ran from upload to production, and the
// freelancers were asked and answered, all through the real services, so this week opens as an ordinary week. Runs after make clear-db, so every row is the baseline's.
const file = (name) => readFile(new URL(name, import.meta.url));

async function ensureEmployee(email, name) {
  const existing = await employees.findByEmail(getPool(), email);
  if (!existing) return employees.insert(getPool(), { name, email, roleKey: 'employee' });
  await query('UPDATE app_user SET name = $2, is_active = true WHERE id = $1', [existing.userId, name]);
  return existing.userId;
}

// Everything the run wrote moves back a week; the shows' own dates stay. Sessions and login codes are not the baseline's.
async function shiftBackAWeek(since) {
  await withTransaction(async (client) => {
    await client.query('UPDATE review_round SET week_start = week_start - 7 WHERE opened_at >= $1', [since]);
    const { rows } = await client.query(
      `SELECT table_name AS t, column_name AS c FROM information_schema.columns
       WHERE table_schema = 'public' AND data_type = 'timestamp with time zone'
         AND table_name NOT IN ('session', 'login_code', 'schema_migrations')`,
    );
    for (const { t, c } of rows) {
      const [table, column] = [client.escapeIdentifier(t), client.escapeIdentifier(c)];
      await client.query(`UPDATE ${table} SET ${column} = ${column} - interval '7 days' WHERE ${column} >= $1`, [since]);
    }
  });
}

const { rows: [{ since }] } = await query('SELECT now() AS since');
// The run below is a manual round. The settings survive clear-db, so automatic may still be on from the last showcase, and
// its timer may already have fetched shows into the empty tables; the lock lets such a sync finish first.
await withTransaction(async (client) => {
  await imports.lock(client);
  await settings.setAutomatic(client, false);
  await client.query('TRUNCATE artist, show_import, review_round RESTART IDENTITY CASCADE');
});
const agentId = await ensureEmployee('agent@dev.local', 'Agent');
const productionId = await ensureEmployee('prod@dev.local', 'Produktion');
const { rows: [admin] } = await query(
  `SELECT u.id FROM employee e JOIN role r ON r.id = e.role_id JOIN app_user u ON u.id = e.user_id
   WHERE r.key = 'admin' AND u.is_active ORDER BY u.id LIMIT 1`,
);
// Step 4 needs a coordinator; an existing choice is kept
const coordinatorId = (await settings.get(getPool())).responsibleCoordinator?.id
  ?? (await settings.setCoordinator(getPool(), admin.id), admin.id);

const artistsFile = await file('artists.xlsx');
await applyImport(artistsFile, (await previewImport(artistsFile)).token, coordinatorId);
await query('UPDATE artist SET agent_user_id = $1, production_user_id = $2', [agentId, productionId]);

const tourplan = await file('tourplan.xlsx');
await applyShowImport(tourplan, { token: (await previewShowImport(tourplan)).token }, coordinatorId);

const roundId = (await current(new Date())).active.id;
await approve(coordinatorId, { stage: 'coordinator' });
await approveStep(roundId, 'review', {}, coordinatorId);
await approveStep(roundId, 'corrections', {}, coordinatorId);
await send(coordinatorId);
const { rows: artists } = await query('SELECT id FROM artist ORDER BY id');
for (const { id } of artists) await approve(agentId, { stage: 'agent', artistId: id });
await approveStep(roundId, 'checkups', {}, coordinatorId);
await approveStep(roundId, 'agentCorrections', {}, coordinatorId);
await approveStep(roundId, 'production', {}, coordinatorId);

// Production approves and sends every artist; every freelancer answers "Kan", except one on every twentieth show, so a
// few shows need a replacement
async function approveAndSend() {
  for (const { id } of artists) {
    const { shows } = await staffing.get(id);
    const toApprove = shows.filter((s) => s.state === 'approve');
    if (toApprove.length) await staffing.approve(id, toApprove.map(({ id: showId, productionAt }) => ({ id: showId, productionAt })), productionId);
    if (toApprove.length || shows.some((s) => s.state === 'send')) await staffing.send(id, null, productionId);
  }
}
await approveAndSend();
const REASONS = ['Jeg spiller med et andet band den dag', 'Jeg er på ferie', 'Familiebegivenhed', 'Syg, beklager'];
const { rows: asked } = await query(
  'SELECT freelancer_user_id AS "freelancerId", show_id AS "showId" FROM show_freelancer WHERE requested_at IS NOT NULL ORDER BY 1, 2',
);
const declined = [...Map.groupBy(asked, (a) => a.showId).values()].filter((_, i) => i % 20 === 7).map(([first]) => first);
for (const [freelancerId, rows] of Map.groupBy(asked, (a) => a.freelancerId)) {
  const no = rows.filter((r) => declined.includes(r)).map((r) => r.showId);
  const yes = rows.filter((r) => !declined.includes(r)).map((r) => r.showId);
  if (yes.length) await answer(freelancerId, { showIds: yes, answer: 'accepted' });
  if (no.length) await answer(freelancerId, { showIds: no, answer: 'declined', reason: REASONS[freelancerId % REASONS.length] });
}

// The week ends done: production swaps each decliner for a freelancer who has the role in a setup, preferably, tells
// the decliner they are off the show, and marks the declines seen
for (const { freelancerId, showId } of declined) {
  const { rows: [sub] } = await query(
    `SELECT f.user_id AS id, sf.relation
     FROM show_freelancer sf
     CROSS JOIN freelancer f
     JOIN app_user u ON u.id = f.user_id AND u.is_active
     LEFT JOIN setup_member m ON m.freelancer_user_id = f.user_id AND m.relation = sf.relation
     WHERE sf.show_id = $1 AND sf.freelancer_user_id = $2
       AND NOT EXISTS (SELECT 1 FROM show_freelancer o WHERE o.show_id = $1 AND o.freelancer_user_id = f.user_id)
     ORDER BY m.relation IS NULL, f.user_id
     LIMIT 1`,
    [showId, freelancerId],
  );
  await replace(showId, freelancerId, { freelancerId: sub.id, relation: sub.relation }, productionId);
}
await approveAndSend();
for (const { id } of artists) {
  const { declines } = await staffing.get(id);
  if (declines.length) await staffing.markSeen(id, declines, productionId);
}

await shiftBackAWeek(since);
await getPool().end();
console.log(`Baseline klar: ${artists.length} artister, runde ${roundId} afsluttet, ${asked.length} svar (${declined.length} kan ikke)`);
