import { selectMember } from './setups.js';
import { ANSWERED, coming } from './staffingRules.js';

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

// How the show s differs from its setup, and whether someone changed it by hand: the show page and the staffing
// page both offer the update from these (FR-048, 003 FR-030)
export const FREELANCERS_DIFF = `
  json_build_object('added', ${members('setup_member', ADDED)}, 'removed', ${members('show_freelancer', REMOVED)})
    AS "freelancersDiff",
  s.freelancers_edited_at AS "freelancersEditedAt",
  (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u WHERE u.id = s.freelancers_edited_by)
    AS "freelancersEditedBy"`;

// Columns of ShowDetail for the show s
export const SHOW_FREELANCERS = `
  ${members('show_freelancer', 'm.show_id = s.id')} AS members,
  ${FREELANCERS_DIFF},
  s.freelancers_locked_at AS "freelancersLockedAt",
  (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u WHERE u.id = s.freelancers_locked_by)
    AS "freelancersLockedBy"`;

// An asked freelancer who leaves a show is kept until the next "Send mail" tells them (analyse C1). Part of
// the deleting statement itself, so neither way of leaving a show can forget it. One who declined the latest
// request already knows. gone is the CTE of deleted rows.
const RECORD_REMOVED = `INSERT INTO show_removal (show_id, freelancer_user_id)
  SELECT m.show_id, m.freelancer_user_id FROM gone m WHERE m.requested_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM show_answer a WHERE a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
                      AND a.answer = 'declined' AND ${ANSWERED})
  ON CONFLICT (show_id, freelancer_user_id) DO UPDATE SET removed_at = now(), notified_at = NULL`;

// A freelancer back on the show before the mail is asked again instead (FR-020)
const FORGET_REMOVED = `DELETE FROM show_removal r USING show_freelancer m
  WHERE m.show_id = r.show_id AND m.freelancer_user_id = r.freelancer_user_id AND r.show_id = ANY($1) AND r.notified_at IS NULL`;

// Only the rows that differ are replaced, so a freelancer who stays with the same relation keeps their
// request and answer (003 research §7). The lock records the list the agent got, so a new copy is no
// longer locked; nor is it edited by hand.
export async function copyFromSetup(client, showIds) {
  if (!showIds.length) return;
  await client.query(
    `WITH gone AS (
       DELETE FROM show_freelancer m USING show s WHERE s.id = ANY($1) AND ${REMOVED}
       RETURNING m.show_id, m.freelancer_user_id, m.requested_at
     )
     ${RECORD_REMOVED}`,
    [showIds],
  );
  await client.query(
    `INSERT INTO show_freelancer (show_id, freelancer_user_id, relation)
     SELECT s.id, m.freelancer_user_id, m.relation
     FROM show s JOIN setup_member m ON m.setup_id = s.setup_id
     WHERE s.id = ANY($1)
     ON CONFLICT DO NOTHING`,
    [showIds],
  );
  await client.query(FORGET_REMOVED, [showIds]);
  await client.query(
    `UPDATE show SET freelancers_locked_at = NULL, freelancers_locked_by = NULL,
       freelancers_edited_at = NULL, freelancers_edited_by = NULL
     WHERE id = ANY($1)`,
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

const COMING = `
  FROM show s JOIN setup st ON st.id = s.setup_id
  WHERE st.artist_id = $1 AND ${coming('$2')}`;
// A show edited by hand is never part of the artist's mass update
const COMING_OUT_OF_SYNC = `${COMING} AND s.freelancers_edited_at IS NULL AND ${OUT_OF_SYNC}`;

// The coming shows the mass update would change, and every show edited by hand: the same shows as the
// show list filtered on them, which the artist page links to
export async function countComing(client, artistId, today) {
  const { rows } = await client.query(
    `SELECT (SELECT count(*) ${COMING_OUT_OF_SYNC})::int AS "outOfSync",
            (SELECT count(*) FROM show s JOIN setup st ON st.id = s.setup_id
             WHERE st.artist_id = $1 AND s.freelancers_edited_at IS NOT NULL)::int AS edited`,
    [artistId, today],
  );
  return rows[0];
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

const markEdited = (client, showId, actorUserId) =>
  client.query('UPDATE show SET freelancers_edited_at = now(), freelancers_edited_by = $2 WHERE id = $1', [showId, actorUserId]);

// Only an active freelancer can be added; false when the freelancer is unknown or deactivated.
// A second add of the same person is a unique violation (23505) for the service to answer.
export async function add(client, { showId, freelancerId, relation, actorUserId }) {
  const { rowCount } = await client.query(
    `INSERT INTO show_freelancer (show_id, freelancer_user_id, relation)
     SELECT $1, f.user_id, $3 FROM freelancer f JOIN app_user u ON u.id = f.user_id
     WHERE f.user_id = $2 AND u.is_active`,
    [showId, freelancerId, relation],
  );
  if (!rowCount) return false;
  await client.query(FORGET_REMOVED, [[showId]]);
  await markEdited(client, showId, actorUserId);
  return true;
}

export async function remove(client, { showId, freelancerId, actorUserId }) {
  const { rows } = await client.query(
    `WITH gone AS (
       DELETE FROM show_freelancer WHERE show_id = $1 AND freelancer_user_id = $2
       RETURNING show_id, freelancer_user_id, requested_at
     ), recorded AS (${RECORD_REMOVED})
     SELECT count(*)::int AS n FROM gone`,
    [showId, freelancerId],
  );
  if (rows[0].n) await markEdited(client, showId, actorUserId);
  return rows[0].n === 1;
}

export async function findMember(client, showId, freelancerId) {
  const { rows } = await client.query(
    `${selectMember('show_freelancer')} WHERE m.show_id = $1 AND m.freelancer_user_id = $2`,
    [showId, freelancerId],
  );
  return rows[0] ?? null;
}
