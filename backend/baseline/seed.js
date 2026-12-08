import { readFile } from 'node:fs/promises';
import { applyImport } from '../src/artists/import/applyImport.js';
import { previewImport } from '../src/artists/import/planImport.js';
import { getPool, query, withTransaction } from '../src/db/pool.js';
import * as employees from '../src/repositories/employees.js';
import * as settings from '../src/repositories/settings.js';
import { approveStep } from '../src/rounds/roundActions.service.js';
import { current } from '../src/rounds/rounds.service.js';
import { approve } from '../src/shows/changes.service.js';
import { send } from '../src/shows/checkups.service.js';
import { applyShowImport } from '../src/shows/import/applyShowImport.js';
import { previewShowImport } from '../src/shows/import/planShowImport.js';

// The showcase's starting point (make baseline): last week's round ran from upload to production through the
// real services, so this week opens as an ordinary week. Runs after make clear-db, so every row is the baseline's.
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

await shiftBackAWeek(since);
await getPool().end();
console.log(`Baseline klar: ${artists.length} artister, runde ${roundId} afsluttet i sidste uge`);
