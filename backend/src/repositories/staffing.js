import { FREELANCERS_DIFF } from './showFreelancers.js';
import { ANSWERED, ASKED, coming, UNSENT } from './staffingRules.js';

// Staffing (003). Fragments are built from fixed aliases, never from input: s is the show, m its show_freelancer.

// FR-003: sent to production, not cancelled, and coming. $today is the caller's parameter number.
const toStaff = (today) => `s.production_at IS NOT NULL AND s.presence <> 'cancelled' AND ${coming(today)}`;
const NEEDS_SEND = `EXISTS (SELECT 1 FROM show_freelancer m JOIN app_user u ON u.id = m.freelancer_user_id
  WHERE m.show_id = s.id AND u.is_active AND ${UNSENT})`;

// A removal not yet told (FR-020); a deactivated freelancer gets no mail, so nothing waits for them
const PENDING_REMOVAL = `EXISTS (SELECT 1 FROM show_removal r JOIN app_user u ON u.id = r.freelancer_user_id
  WHERE r.show_id = s.id AND r.notified_at IS NULL AND u.is_active)`;

// The oldest current decline from a freelancer still on the show: the production manager must find someone
// else, so it holds the staffing task until the freelancer is swapped or removed (FR-015)
const DECLINED_AT = `(SELECT min(a.answered_at) FROM show_freelancer m
  JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
  WHERE m.show_id = s.id AND a.answer = 'declined' AND ${ANSWERED} AND ${ASKED})`;

// A time the page showed against the column: JSON has milliseconds and the column microseconds, hence the margin
const sameInstant = (column, shown) => `abs(extract(epoch FROM ${column} - ${shown})) < 0.001`;

const userRef = (id) => `(SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u WHERE u.id = ${id})`;
// A deactivated production manager counts as none (FR-001)
const PRODUCTION = `CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name) END`;

// FR-002: the round's shows for the released artists. A new hand-over clears the approval, since the
// show has changed since it was approved. production_at, requested_at and answered_at are compared across
// transactions, so they take the clock at the write, not the transaction's start: a transaction that waited on
// a lock would otherwise stamp a time before what it waited for.
export async function release(client, roundId, artistIds) {
  await client.query(
    `UPDATE show s SET production_at = clock_timestamp(), staffing_approved_at = NULL, staffing_approved_by = NULL
     FROM setup st
     WHERE st.id = s.setup_id AND st.artist_id = ANY($2)
       AND s.id IN (SELECT show_id FROM show_change WHERE round_id = $1)`,
    [roundId, artistIds],
  );
}

export async function artist(client, artistId) {
  const { rows } = await client.query(
    `SELECT a.id, a.name, ${PRODUCTION} AS production
     FROM artist a LEFT JOIN app_user p ON p.id = a.production_user_id AND p.is_active
     WHERE a.id = $1`,
    [artistId],
  );
  return rows[0] ?? null;
}

// Timestamps inside json_agg come back as text; the service turns them into dates for memberState.
// extra is a fixed column list from this file, never input.
const selectStaffing = (extra = '') => `
  SELECT ${extra} s.id, s.start_date::text AS "startDate", s.end_date::text AS "endDate", s.time_text AS "timeText",
            s.venue, s.city, st.name AS "setupName", s.set_length AS "setLength", s.stage, s.notes,
            s.setup_text AS "setupText", s.systemone_status AS "systemoneStatus", s.production_at AS "productionAt",
            CASE WHEN s.staffing_approved_at IS NULL THEN 'approve' WHEN ${NEEDS_SEND} OR ${PENDING_REMOVAL} THEN 'send'
                 WHEN ${DECLINED_AT} IS NOT NULL THEN 'replace' ELSE 'sent' END AS state,
            s.staffing_approved_at AS "approvedAt", ${userRef('s.staffing_approved_by')} AS "approvedBy",
            COALESCE((
              SELECT json_agg(x ORDER BY x.name, x."freelancerId") FROM (
                SELECT u.id AS "freelancerId", u.name, u.email, f.phone, m.relation, u.is_active AS "isActive",
                       m.requested_at AS "requestedAt", a.answer, a.reason, a.answered_at AS "answeredAt",
                       ${userRef('a.answered_by')} AS "answeredBy"
                FROM show_freelancer m
                JOIN app_user u ON u.id = m.freelancer_user_id
                JOIN freelancer f ON f.user_id = u.id
                LEFT JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
                WHERE m.show_id = s.id
              ) x
            ), '[]') AS members,
            COALESCE((
              SELECT json_agg(json_build_object('freelancerId', u.id, 'name', u.name, 'email', u.email, 'reason', a.reason,
                                                'answeredAt', a.answered_at) ORDER BY a.answered_at)
              FROM show_answer a JOIN app_user u ON u.id = a.freelancer_user_id
              WHERE a.show_id = s.id AND a.answer = 'declined'
                AND NOT EXISTS (SELECT 1 FROM show_freelancer m WHERE m.show_id = s.id AND m.freelancer_user_id = a.freelancer_user_id)
            ), '[]') AS "formerDeclines",
            COALESCE((
              SELECT json_agg(json_build_object('freelancerId', u.id, 'name', u.name, 'email', u.email, 'removedAt', r.removed_at) ORDER BY u.name)
              FROM show_removal r JOIN app_user u ON u.id = r.freelancer_user_id
              WHERE r.show_id = s.id AND r.notified_at IS NULL AND u.is_active
            ), '[]') AS removals,
            ${FREELANCERS_DIFF}
     FROM show s JOIN setup st ON st.id = s.setup_id`;

export async function shows(client, artistId, today) {
  const { rows } = await client.query(
    `${selectStaffing()} WHERE st.artist_id = $1 AND ${toStaff('$2')} ORDER BY s.start_date, s.time_text, s.id`,
    [artistId, today],
  );
  return rows;
}

// The staffing overview across artists: the same shows, with their artist and production manager.
// ponytail: every show's members in one query; page it per artist if the number of shows to staff grows large.
export async function allShows(client, today) {
  const { rows } = await client.query(
    `${selectStaffing(`ar.id AS "artistId", ar.name AS "artistName", ${PRODUCTION} AS production,`)}
     JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN app_user p ON p.id = ar.production_user_id AND p.is_active
     WHERE ${toStaff('$1')} ORDER BY ar.name, ar.id, s.start_date, s.id`,
    [today],
  );
  return rows;
}

// The show page's view of the same staffing, also before the show reaches production (FR-026)
export async function show(client, showId) {
  const { rows } = await client.query(`${selectStaffing()} WHERE s.id = $1`, [showId]);
  return rows[0] ?? null;
}

// The given shows that are the artist's to staff, still at the hand-over the page showed, so a page fetched
// before a new hand-over never approves the changed show unseen. Row-locked so a release waits for the approval.
export async function staffable(client, artistId, shown, today) {
  const { rows } = await client.query(
    `SELECT s.id FROM show s JOIN setup st ON st.id = s.setup_id
     WHERE st.artist_id = $1 AND ${toStaff('$4')}
       AND EXISTS (SELECT 1 FROM unnest($2::bigint[], $3::timestamptz[]) AS shown(id, production_at)
                   WHERE shown.id = s.id AND ${sameInstant('s.production_at', 'shown.production_at')})
     FOR UPDATE OF s`,
    [artistId, shown.map((s) => s.id), shown.map((s) => s.productionAt), today],
  );
  return rows.map((r) => r.id);
}

// Already approved shows keep their first who and when
export async function approve(client, showIds, actorUserId) {
  const { rowCount } = await client.query(
    'UPDATE show SET staffing_approved_at = now(), staffing_approved_by = $2 WHERE id = ANY($1) AND staffing_approved_at IS NULL',
    [showIds, actorUserId],
  );
  return rowCount;
}

// FR-007: active freelancers on the artist's ($1) approved shows to staff ($2 today), not asked since the hand-over
const TO_ASK = `st.artist_id = $1 AND ${toStaff('$2')} AND s.staffing_approved_at IS NOT NULL AND u.is_active AND ${UNSENT}`;

// The freelancers a send will ask, locked in id order before anything of theirs is written. Answers and links
// take the same lock first (freelancers.lock), so a send never deadlocks with them, and two sends to the same
// freelancer run one after the other and leave one link (FR-028).
export async function lockToAsk(client, artistId, today) {
  const { rows } = await client.query(
    `SELECT user_id AS id FROM freelancer WHERE user_id IN (
       SELECT m.freelancer_user_id FROM show_freelancer m
       JOIN show s ON s.id = m.show_id JOIN setup st ON st.id = s.setup_id JOIN app_user u ON u.id = m.freelancer_user_id
       WHERE ${TO_ASK})
     ORDER BY user_id FOR UPDATE`,
    [artistId, today],
  );
  return rows.map((r) => r.id);
}

// Only the freelancers locked by lockToAsk; one added since waits for the next send. One statement is both the
// list and the row lock, so two sends never ask the same freelancer twice.
export async function request(client, artistId, today, freelancerIds) {
  const { rows } = await client.query(
    `UPDATE show_freelancer m SET requested_at = clock_timestamp()
     FROM show s, setup st, artist ar, app_user u
     WHERE s.id = m.show_id AND st.id = s.setup_id AND ar.id = st.artist_id AND u.id = m.freelancer_user_id
       AND ${TO_ASK} AND m.freelancer_user_id = ANY($3)
     RETURNING u.id AS "freelancerId", u.name, u.email, m.relation, ar.name AS "artistName", s.id AS "showId",
               s.start_date::text AS "startDate", s.end_date::text AS "endDate", s.time_text AS "timeText", s.venue, s.city`,
    [artistId, today, freelancerIds],
  );
  return rows;
}

// FR-020: told in the same send and mail as new shows, whether or not the show is approved, since the
// freelancer is already off it
export async function notifyRemovals(client, artistId, today) {
  const { rows } = await client.query(
    `UPDATE show_removal r SET notified_at = now()
     FROM show s, setup st, artist ar, app_user u
     WHERE s.id = r.show_id AND st.id = s.setup_id AND ar.id = st.artist_id AND u.id = r.freelancer_user_id
       AND st.artist_id = $1 AND ${toStaff('$2')} AND r.notified_at IS NULL AND u.is_active
     RETURNING u.id AS "freelancerId", u.name, u.email, ar.name AS "artistName", s.id AS "showId",
               s.start_date::text AS "startDate", s.end_date::text AS "endDate", s.time_text AS "timeText", s.venue, s.city`,
    [artistId, today],
  );
  return rows;
}

export async function unseenDeclines(client, artistId) {
  const { rows } = await client.query(
    `SELECT a.show_id AS "showId", u.id AS "freelancerId", u.name, s.start_date::text AS "startDate",
            s.end_date::text AS "endDate", s.venue, s.city, a.reason, a.answered_at AS "answeredAt"
     FROM show_answer a
     JOIN show s ON s.id = a.show_id
     JOIN setup st ON st.id = s.setup_id
     JOIN app_user u ON u.id = a.freelancer_user_id
     WHERE st.artist_id = $1 AND a.answer = 'declined' AND a.seen_at IS NULL
     ORDER BY a.answered_at, s.start_date, s.id`,
    [artistId],
  );
  return rows;
}

// Only the declines the page showed, at the time it showed them, so a new decline of the same show is never
// marked unseen (FR-019, analyse H1)
export async function markSeen(client, artistId, declines, actorUserId) {
  const { rowCount } = await client.query(
    `UPDATE show_answer a SET seen_at = now(), seen_by = $5
     FROM show s, setup st, unnest($2::bigint[], $3::bigint[], $4::timestamptz[]) AS shown(show_id, freelancer_id, answered_at)
     WHERE s.id = a.show_id AND st.id = s.setup_id AND st.artist_id = $1
       AND a.show_id = shown.show_id AND a.freelancer_user_id = shown.freelancer_id
       AND ${sameInstant('a.answered_at', 'shown.answered_at')}
       AND a.answer = 'declined' AND a.seen_at IS NULL`,
    [artistId, declines.map((d) => d.showId), declines.map((d) => d.freelancerId), declines.map((d) => d.answeredAt), actorUserId],
  );
  return rowCount;
}

// Tasks (FR-015, FR-019): one per artist, with the oldest that waits for the deadline
export async function openStaffing(client, today) {
  const { rows } = await client.query(
    `SELECT ar.id, ar.name, min(COALESCE(${DECLINED_AT}, s.production_at)) AS "oldestAt", count(*)::int AS shows, ${PRODUCTION} AS production
     FROM show s JOIN setup st ON st.id = s.setup_id JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN app_user p ON p.id = ar.production_user_id AND p.is_active
     WHERE ${toStaff('$1')} AND (s.staffing_approved_at IS NULL OR ${NEEDS_SEND} OR ${PENDING_REMOVAL} OR ${DECLINED_AT} IS NOT NULL)
     GROUP BY ar.id, p.id
     ORDER BY ar.name, ar.id`,
    [today],
  );
  return rows;
}

export async function openDeclines(client) {
  const { rows } = await client.query(
    `SELECT ar.id, ar.name, min(a.answered_at) AS "oldestAt", count(*)::int AS declines, ${PRODUCTION} AS production
     FROM show_answer a JOIN show s ON s.id = a.show_id JOIN setup st ON st.id = s.setup_id JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN app_user p ON p.id = ar.production_user_id AND p.is_active
     WHERE a.answer = 'declined' AND a.seen_at IS NULL
     GROUP BY ar.id, p.id
     ORDER BY ar.name, ar.id`,
  );
  return rows;
}

// A round's shows in its history (004 FR-004): their staffing as it is now, also before production and once past
export async function byIds(client, showIds) {
  const { rows } = await client.query(
    `${selectStaffing(`st.artist_id AS "artistId", s.presence = 'cancelled' AS cancelled,`)}
     WHERE s.id = ANY($1) ORDER BY s.start_date, s.time_text, s.id`,
    [showIds],
  );
  return rows;
}
