import { selectMember } from './setups.js';

// A show's freelancers are its own copy of its setup's (migration 006). Only a new show, a change of
// setup and the explicit sync copy them again; an artist import changes the setup alone.

// Compared on person and relation, so a changed relation shows as one out and one in. s is the show.
const ADDED = `m.setup_id = s.setup_id AND NOT EXISTS (
  SELECT 1 FROM show_freelancer x
  WHERE x.show_id = s.id AND x.freelancer_user_id = m.freelancer_user_id AND x.relation = m.relation)`;
const REMOVED = `m.show_id = s.id AND NOT EXISTS (
  SELECT 1 FROM setup_member x
  WHERE x.setup_id = s.setup_id AND x.freelancer_user_id = m.freelancer_user_id AND x.relation = m.relation)`;

const OUT_OF_SYNC = `(EXISTS (SELECT 1 FROM setup_member m WHERE ${ADDED})
  OR EXISTS (SELECT 1 FROM show_freelancer m WHERE ${REMOVED}))`;

const members = (table, where) => `COALESCE((
  SELECT json_agg(mm ORDER BY mm.name, mm."freelancerId") FROM (${selectMember(table)} WHERE ${where}) mm
), '[]')`;

// Columns of ShowDetail for the show s
export const SHOW_FREELANCERS = `
  ${members('show_freelancer', 'm.show_id = s.id')} AS members,
  json_build_object('added', ${members('setup_member', ADDED)}, 'removed', ${members('show_freelancer', REMOVED)})
    AS "freelancersDiff",
  s.freelancers_locked_at AS "freelancersLockedAt",
  (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u WHERE u.id = s.freelancers_locked_by)
    AS "freelancersLockedBy"`;

// The lock records the list the agent got, so a new copy is no longer locked
export async function copyFromSetup(client, showIds) {
  if (!showIds.length) return;
  await client.query('DELETE FROM show_freelancer WHERE show_id = ANY($1)', [showIds]);
  await client.query(
    `INSERT INTO show_freelancer (show_id, freelancer_user_id, relation)
     SELECT s.id, m.freelancer_user_id, m.relation
     FROM show s JOIN setup_member m ON m.setup_id = s.setup_id
     WHERE s.id = ANY($1)`,
    [showIds],
  );
  await client.query(
    'UPDATE show SET freelancers_locked_at = NULL, freelancers_locked_by = NULL WHERE id = ANY($1)',
    [showIds],
  );
}

// null for an unknown show. A show already like its setup keeps its lock.
export async function syncShow(client, showId) {
  const { rows } = await client.query(
    `SELECT (SELECT count(*) FROM setup_member m WHERE ${ADDED})::int AS added,
            (SELECT count(*) FROM show_freelancer m WHERE ${REMOVED})::int AS removed
     FROM show s WHERE s.id = $1`,
    [showId],
  );
  if (rows[0] && rows[0].added + rows[0].removed > 0) await copyFromSetup(client, [showId]);
  return rows[0] ?? null;
}

const COMING_OUT_OF_SYNC = `
  FROM show s JOIN setup st ON st.id = s.setup_id
  WHERE st.artist_id = $1 AND s.start_date >= $2 AND ${OUT_OF_SYNC}`;

export async function countComingOutOfSync(client, artistId, today) {
  const { rows } = await client.query(`SELECT count(*)::int AS n ${COMING_OUT_OF_SYNC}`, [artistId, today]);
  return rows[0].n;
}

export async function syncComing(client, artistId, today) {
  const { rows } = await client.query(`SELECT s.id ${COMING_OUT_OF_SYNC}`, [artistId, today]);
  await copyFromSetup(client, rows.map((r) => r.id));
  return rows.length;
}

// "Send til agenter" (FR-024): the shows whose changes went to the agent in the round
export async function lockForRound(client, roundId, actorUserId) {
  await client.query(
    `UPDATE show SET freelancers_locked_at = now(), freelancers_locked_by = $2
     WHERE id IN (SELECT show_id FROM show_change WHERE round_id = $1)`,
    [roundId, actorUserId],
  );
}
