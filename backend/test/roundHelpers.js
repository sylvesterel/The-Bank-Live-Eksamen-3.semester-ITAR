import { getPool, query } from '../src/db/pool.js';
import { current } from '../src/rounds/rounds.service.js';
import { applyShowImport } from '../src/shows/import/applyShowImport.js';
import { previewShowImport } from '../src/shows/import/planShowImport.js';

// Monday 6 January 2020; Copenhagen is UTC+1 in winter, so 07:00 local is 06:00Z
export const MONDAY = new Date('2020-01-06T06:00:00Z');
export const TUESDAY = new Date('2020-01-07T09:00:00Z');
export const FRIDAY = new Date('2020-01-10T09:00:00Z');
export const NEXT_MONDAY = new Date('2020-01-13T06:00:00Z');
export const ADMINS = { kind: 'role', role: 'admin', name: 'Administratorer' };

// Called directly, so the round opens at a simulated time. options are apply's query besides the token.
export async function importAt(file, actorUserId, now, options = {}) {
  const buffer = Buffer.from(file);
  const { token } = await previewShowImport(buffer);
  return applyShowImport(buffer, { token, ...options }, actorUserId, now);
}

export const roundsAt = (now) => current(getPool(), now);
export const step = (round, key) => round.steps.find((s) => s.key === key);
export const rows = async (sql, params) => (await query(sql, params)).rows;
export const artistId = async (name) => (await rows('SELECT id FROM artist WHERE name = $1', [name]))[0].id;
export const showId = async (venue) => (await rows('SELECT id FROM show WHERE venue = $1', [venue]))[0].id;
export const events = async (key, actorUserId) =>
  (await rows(`SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id
               WHERE t.key = $1 AND e.actor_user_id = $2`, [key, actorUserId]))[0].n;

export function roundApi(call) {
  return {
    approveStep: (id, key, body = {}) => call(`/api/rounds/${id}/steps/${key}/approve`, { method: 'POST', body }),
    skip: (id) => call(`/api/rounds/${id}/skip`, { method: 'POST' }),
    send: () => call('/api/agent-checkups/send', { method: 'POST' }),
    correct: (id, field, value, checkup = false) =>
      call(`/api/shows/${id}/corrections`, { method: 'POST', body: { field, value, checkup } }),
    approveAgent: (artistId) => call('/api/show-changes/approve', { method: 'POST', body: { stage: 'agent', artistId } }),
  };
}
