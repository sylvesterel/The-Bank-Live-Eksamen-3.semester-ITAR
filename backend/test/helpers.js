import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { SESSION_COOKIE } from '../src/config/auth.js';
import { getConfig } from '../src/config/env.js';
import { migrate } from '../src/db/migrate.js';
import { getPool, query } from '../src/db/pool.js';
import { createSession } from '../src/http/session.js';
import * as artists from '../src/repositories/artists.js';
import * as employees from '../src/repositories/employees.js';
import * as setups from '../src/repositories/setups.js';
import * as users from '../src/repositories/users.js';

export async function startTestApp() {
  await migrate();
  const server = createApp(getConfig(), { authIpLimit: 10_000 }).listen(0);
  await once(server, 'listening');
  return {
    baseUrl: `http://localhost:${server.address().port}`,
    close: async () => {
      // fetch keeps connections alive, and an open pool would keep the test process running
      server.closeAllConnections();
      server.close();
      await getPool().end();
    },
  };
}

export async function resetDb() {
  const { rows } = await query('SELECT current_database() AS db');
  if (!rows[0].db.endsWith('_test')) throw new Error(`Nægter at tømme ${rows[0].db}`);
  await query(
    `TRUNCATE app_user, session, login_code, security_event, artist, setup, setup_member,
              show, show_import, show_change, correction, review_round, app_setting RESTART IDENTITY CASCADE`,
  );
  // The migration's single settings row; TRUNCATE takes it anyway, since it references employee
  await query('INSERT INTO app_setting DEFAULT VALUES');
}

let seq = 0;
const uniqueEmail = (prefix) => `${prefix}${++seq}.${Date.now()}@test.local`;

export async function createEmployee({ role = 'employee', active = true } = {}) {
  const email = uniqueEmail(role);
  const name = `Test ${role} ${seq}`;
  const id = await employees.insert(getPool(), { name, email, roleKey: role });
  if (!active) await users.setActive(getPool(), id, false);
  return { id, email, name };
}

export async function createFreelancer({ active = true } = {}) {
  const email = uniqueEmail('freelancer');
  const name = `Test freelancer ${seq}`;
  const { rows } = await query(
    `WITH u AS (
       INSERT INTO app_user (kind, email, name, is_active)
       VALUES ('freelancer', $1, $2, $3) RETURNING id
     )
     INSERT INTO freelancer (user_id, phone) SELECT id, '+45 12345678' FROM u
     RETURNING user_id AS id`,
    [email, name, active],
  );
  return { id: rows[0].id, email, name };
}

export async function createSetup() {
  const artistName = `Testartist ${++seq}`;
  const artistId = await artists.findOrCreateByName(getPool(), artistName);
  const id = await setups.insert(getPool(), { artistId, name: 'Band', systemoneName: `${artistName} - Band` });
  return { id, artistId };
}

export async function createMember() {
  const setup = await createSetup();
  const freelancer = await createFreelancer();
  await setups.addMember(getPool(), setup.id, freelancer.id, 'Bassist');
  return { ...setup, freelancerId: freelancer.id };
}

export async function createShow({
  setupId,
  startDate = '2030-06-01',
  endDate = startDate,
  venue = 'Testvenue',
  city = 'Testby',
  timeText = null,
  setLength = null,
  setupText = null,
  notes = null,
  stage = null,
  systemoneStatus = null,
  fee = '0',
  breakeven = null,
  currency = null,
  visibility = null,
  presence = 'present',
} = {}) {
  setupId ??= (await createSetup()).id;
  const { rows } = await query(
    `INSERT INTO show (setup_id, start_date, end_date, venue, city, time_text, set_length, setup_text,
                       notes, stage, systemone_status, fee, breakeven, currency, visibility, presence)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
     RETURNING id`,
    [setupId, startDate, endDate, venue, city, timeText, setLength, setupText, notes, stage, systemoneStatus,
     fee, breakeven, currency, visibility, presence],
  );
  return { id: rows[0].id, setupId };
}

export async function setAgent(artistId, userId) {
  await query('UPDATE artist SET agent_user_id = $2 WHERE id = $1', [artistId, userId]);
}

export async function setCoordinator(userId) {
  await query('UPDATE app_setting SET responsible_coordinator_user_id = $1', [userId]);
}

// For tests of the import itself: each import gets a round of its own, so the lock on a round that has
// its extract (importLock.test.js) is not in the way. Also for tests that need a state no import gives.
export async function closeActiveRound() {
  await query("UPDATE review_round SET outcome = 'skipped', closed_at = now() WHERE outcome IS NULL AND sent_at IS NULL");
}

export async function sessionFor(userId) {
  return `${SESSION_COOKIE}=${await createSession(userId)}`;
}

export async function clearMail() {
  await fetch(`${process.env.MAILPIT_API_URL}/api/v1/messages`, { method: 'DELETE' });
}

export async function latestMail() {
  const res = await fetch(`${process.env.MAILPIT_API_URL}/api/v1/message/latest`);
  return res.ok ? res.json() : null;
}

// With `type`, body is sent as is (a file upload); otherwise as JSON
export function api(baseUrl, cookie) {
  return async (path, { method = 'GET', body, type } = {}) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(cookie && { cookie }),
        ...(body !== undefined && { 'content-type': type ?? 'application/json' }),
      },
      body: body === undefined || type ? body : JSON.stringify(body),
    });
    const isJson = res.headers.get('content-type')?.includes('json');
    return { status: res.status, body: isJson ? await res.json() : null, headers: res.headers };
  };
}

// One artist at a time with the shows on screen, as the review does (FR-015)
export async function approveArtist(call, artistId) {
  const { rows } = await query(
    `SELECT DISTINCT c.show_id AS id FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
     WHERE st.artist_id = $1 AND c.coordinator_approved_at IS NULL ORDER BY 1`,
    [artistId],
  );
  return call('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', artistId, showIds: rows.map((r) => r.id) } });
}

export async function approveAllArtists(call) {
  const { rows } = await query(
    `SELECT DISTINCT st.artist_id AS id FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
     WHERE c.coordinator_approved_at IS NULL ORDER BY 1`,
  );
  for (const { id } of rows) await approveArtist(call, id);
}
