import { page, TOTAL } from './paging.js';
import { inRound } from './showChanges.js';

// Fixed column per approvable step, never built from input; step 7 is the round closing as 'done'
const COLUMNS = {
  upload: 'upload_done',
  review: 'review_done',
  corrections: 'corrections_done',
  send: 'sent',
  checkups: 'checkups_done',
  agentCorrections: 'agent_corrections_done',
  production: 'closed',
};

// Named columns, so the summary (FR-003) comes only where one round is shown, never with a page of the history
const STEP_COLUMNS = Object.values(COLUMNS).flatMap((col) => [`r.${col}_at`, `r.${col}_by`]).join(', ');
const BY = ['r.opened_by', ...Object.values(COLUMNS).map((col) => `r.${col}_by`)].join(', ');
const select = (extra = '') => `
  SELECT r.id, r.week_start::text AS week, r.opened_at, r.opened_by, r.outcome, r.closed_note, r.automatic, ${STEP_COLUMNS} ${extra},
         (SELECT json_object_agg(u.id, u.name) FROM app_user u WHERE u.id IN (${BY})) AS names
  FROM review_round r`;
const SELECT = select();
const WITH_SUMMARY = select(', r.summary');

function toRound(row) {
  if (!row) return null;
  const by = (id) => (id === null ? null : { id, name: row.names[id] });
  const approvals = Object.fromEntries(
    Object.entries(COLUMNS).map(([key, col]) => [key, { at: row[`${col}_at`], by: by(row[`${col}_by`]) }]),
  );
  // Skipped, up to date and unresolved also close the round, without step 7 being approved
  if (row.outcome !== 'done') approvals.production = { at: null, by: null };
  return {
    id: row.id,
    weekStart: row.week,
    openedAt: row.opened_at,
    openedBy: by(row.opened_by),
    outcome: row.outcome,
    closedAt: row.closed_at,
    closedBy: by(row.closed_by),
    note: row.closed_note,
    automatic: row.automatic,
    summary: row.summary ?? null,
    approvals,
  };
}

const WEEK = `SELECT date_trunc('week', $1::timestamptz AT TIME ZONE $2)::date AS week_start,
                     $1::timestamptz AT TIME ZONE $2 AS local, automatic,
                     CASE WHEN automatic THEN round_interval_weeks ELSE 1 END AS weeks
              FROM app_setting`;

// The Monday whose round is the next one due: the interval after the last round, but never an earlier week than w's.
// Manual rounds are weekly.
const NEXT_MONDAY = `GREATEST(w.week_start,
  (SELECT max(r.week_start) + 7 * w.weeks FROM review_round r WHERE r.week_start <= w.week_start))`;
const DUE = `w.local >= ${NEXT_MONDAY} + make_interval(hours => $3)`;
const NO_ACTIVE = 'NOT EXISTS (SELECT 1 FROM review_round r WHERE r.outcome IS NULL AND r.sent_at IS NULL)';

// The Monday timer: from openHour on Monday, unless the week (or, automatic, the interval) already had a round.
// ON CONFLICT is the one-active index, so an active round from an earlier week continues (FR-031).
export async function openWeekly(client, now, timeZone, openHour) {
  const { rowCount } = await client.query(
    `INSERT INTO review_round (week_start, opened_at, automatic)
     SELECT week_start, $1, automatic FROM (${WEEK}) w WHERE ${DUE}
     ON CONFLICT DO NOTHING`,
    [now, timeZone, openHour],
  );
  return rowCount === 1;
}

// Whether the timer has an automatic round to open
export async function automaticDue(client, now, timeZone, openHour) {
  const { rows } = await client.query(`SELECT w.automatic AND ${DUE} AND ${NO_ACTIVE} AS due FROM (${WEEK}) w`, [now, timeZone, openHour]);
  return rows[0].due;
}

// null while a round awaits the coordinator. One already due opens as soon as SystemOne answers, so its date is today.
export async function nextOpening(client, now, timeZone) {
  const { rows } = await client.query(
    `SELECT CASE WHEN ${NO_ACTIVE} THEN GREATEST(${NEXT_MONDAY}, w.local::date)::text END AS next FROM (${WEEK}) w`,
    [now, timeZone],
  );
  return rows[0].next;
}

// An import opens a round whenever none is active (FR-031)
export async function openNow(client, now, timeZone, actorUserId) {
  await client.query(
    `INSERT INTO review_round (week_start, opened_at, opened_by, automatic)
     SELECT week_start, $1, $3, automatic FROM (${WEEK}) w
     ON CONFLICT DO NOTHING`,
    [now, timeZone, actorUserId],
  );
}

// Active: open and not sent. The row lock makes approvals and imports wait for each other.
export async function active(client, { lock = false } = {}) {
  const { rows } = await client.query(`${SELECT} WHERE r.outcome IS NULL AND r.sent_at IS NULL ${lock ? 'FOR UPDATE OF r' : ''}`);
  return toRound(rows[0]);
}

export async function followUp(client) {
  const { rows } = await client.query(`${SELECT} WHERE r.outcome IS NULL AND r.sent_at IS NOT NULL ORDER BY r.id`);
  return rows.map(toRound);
}

export async function latest(client) {
  const { rows } = await client.query(`${WITH_SUMMARY} WHERE r.outcome IS NOT NULL ORDER BY r.closed_at DESC, r.id DESC LIMIT 1`);
  return toRound(rows[0]);
}

// Newest first, open or closed, for the round history (FR-005)
export async function list(client, { limit, offset }) {
  const { rows } = await client.query(
    `${select(`, ${TOTAL}`)} ORDER BY r.opened_at DESC, r.id DESC LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  const { items, total } = page(rows);
  return { items: items.map(toRound), total };
}

export async function findById(client, id) {
  const { rows } = await client.query(`${WITH_SUMMARY} WHERE r.id = $1`, [id]);
  return toRound(rows[0]);
}

export async function findOpen(client, id) {
  const { rows } = await client.query(`${SELECT} WHERE r.id = $1 AND r.outcome IS NULL FOR UPDATE OF r`, [id]);
  return toRound(rows[0]);
}

// The open rounds follow the setting; a closed one keeps the steps it had
export async function setAutomatic(client, automatic) {
  await client.query('UPDATE review_round SET automatic = $1 WHERE outcome IS NULL', [automatic]);
}

export async function setStep(client, id, key, actorUserId) {
  const col = COLUMNS[key];
  await client.query(`UPDATE review_round SET ${col}_at = now(), ${col}_by = $2 WHERE id = $1 AND ${col}_at IS NULL`, [id, actorUserId]);
}

// The columns come from COLUMNS, never from input. Later steps go with earlier ones, so the CHECKs hold.
export async function clearSteps(client, id, keys) {
  const set = keys.map((key) => `${COLUMNS[key]}_at = NULL, ${COLUMNS[key]}_by = NULL`).join(', ');
  await client.query(`UPDATE review_round SET ${set} WHERE id = $1`, [id]);
}

export async function close(client, id, outcome, actorUserId, note, summary) {
  await client.query(
    `UPDATE review_round SET outcome = $2, closed_at = now(), closed_by = $3, closed_note = $4, summary = $5
     WHERE id = $1 AND outcome IS NULL`,
    [id, outcome, actorUserId, note, summary],
  );
}

// FR-021: sent to production per artist; the first who and when stand. Returns the artists handed over now.
export async function toProduction(client, roundId, artistIds, actorUserId) {
  const { rows } = await client.query(
    `UPDATE round_artist SET production_at = now(), production_by = $3
     WHERE round_id = $1 AND artist_id = ANY($2) AND production_at IS NULL
     RETURNING artist_id AS "artistId"`,
    [roundId, artistIds, actorUserId],
  );
  return rows.map((r) => r.artistId);
}

// An artist the round sends to the agent again (after FR-023) is sent on again too
export async function clearReleased(client, roundId, artistIds) {
  await client.query('DELETE FROM round_artist WHERE round_id = $1 AND artist_id = ANY($2) AND production_at IS NULL', [roundId, artistIds]);
}

// A repeated release keeps the first one's who and when
export async function release(client, roundId, artistIds, actorUserId) {
  await client.query(
    `INSERT INTO round_artist (round_id, artist_id, released_by)
     SELECT $1, unnest($2::bigint[]), $3 ON CONFLICT DO NOTHING`,
    [roundId, artistIds, actorUserId],
  );
}

// Kind counts of the changes matching a filter on ch
const kinds = (where) => `json_build_object(${['new', 'changed', 'missing', 'returned']
  .map((k) => `'${k}', count(*) FILTER (WHERE ch.kind = '${k}' AND ${where})`).join(', ')})`;

// The round's artists (data-model.md): before sending, those with changes not yet sent; after, those
// with changes sent in it. Coordinator corrections have no round, so any open one counts. Kinds come
// per stage (awaiting the coordinator, approved and unsent, sent in this round); the state picks one.
export async function artists(client, roundId, sent) {
  const { rows } = await client.query(
    `WITH ch AS (
       SELECT st.artist_id, c.kind, c.coordinator_approved_at AS approved, c.sent_to_agent_at AS sent,
              c.agent_approved_at AS checked, c.round_id, c.show_id, c.checkup_by
       FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
       WHERE (c.round_id = $1 OR (NOT $2 AND c.sent_to_agent_at IS NULL)) AND ${inRound('c', 's')}
     ), co AS (
       SELECT st.artist_id, count(*) FILTER (WHERE c.round_id IS NULL)::int AS coordinator,
              count(*) FILTER (WHERE c.round_id = $1)::int AS agent
       FROM correction c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
       WHERE c.resolution IS NULL GROUP BY st.artist_id
     )
     SELECT a.id AS "artistId", a.name,
            json_build_object('pending', ${kinds('ch.approved IS NULL')},
                              'approved', ${kinds('ch.approved IS NOT NULL AND ch.sent IS NULL')},
                              'sent', ${kinds('ch.round_id = $1')}) AS kinds,
            json_agg(DISTINCT ch.show_id) AS "showIds",
            count(*) FILTER (WHERE ch.approved IS NULL)::int AS pending,
            count(*) FILTER (WHERE ch.approved IS NOT NULL AND ch.sent IS NULL)::int AS unsent,
            count(*) FILTER (WHERE ch.round_id = $1)::int AS sent,
            count(*) FILTER (WHERE ch.round_id = $1 AND ch.checked IS NULL)::int AS unchecked,
            min(ch.sent) FILTER (WHERE ch.round_id = $1 AND ch.checked IS NULL) AS "oldestSentAt",
            COALESCE(co.coordinator, 0) AS "coordinatorCorrections", COALESCE(co.agent, 0) AS "agentCorrections",
            CASE WHEN ag.id IS NULL THEN NULL ELSE json_build_object('id', ag.id, 'name', ag.name) END AS agent,
            -- 005 FR-007: who took over the check-up sent in the round; it stays after the approval, as history
            (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u
             WHERE u.id = max(ch.checkup_by) FILTER (WHERE ch.round_id = $1) AND u.is_active) AS "checkupBy",
            CASE WHEN pm.id IS NULL THEN NULL ELSE json_build_object('id', pm.id, 'name', pm.name) END AS production,
            ra.released_at AS "releasedAt", ra.moved_from IS NOT NULL AS "movedIn",
            CASE WHEN rb.id IS NULL THEN NULL ELSE json_build_object('id', rb.id, 'name', rb.name) END AS "releasedBy",
            ra.production_at AS "productionAt",
            CASE WHEN pb.id IS NULL THEN NULL ELSE json_build_object('id', pb.id, 'name', pb.name) END AS "productionBy"
     FROM ch
     JOIN artist a ON a.id = ch.artist_id
     LEFT JOIN co ON co.artist_id = a.id
     LEFT JOIN app_user ag ON ag.id = a.agent_user_id AND ag.is_active
     LEFT JOIN app_user pm ON pm.id = a.production_user_id AND pm.is_active
     LEFT JOIN round_artist ra ON ra.round_id = $1 AND ra.artist_id = a.id
     LEFT JOIN app_user rb ON rb.id = ra.released_by
     LEFT JOIN app_user pb ON pb.id = ra.production_by
     GROUP BY a.id, co.coordinator, co.agent, ag.id, pm.id, ra.released_at, ra.moved_from, rb.id, ra.production_at, pb.id
     ORDER BY a.name, a.id`,
    [roundId, sent],
  );
  return rows;
}

export async function openAgentCorrections(client, roundId) {
  const { rows } = await client.query(
    'SELECT count(*)::int AS count, min(created_at) AS "oldestCreatedAt" FROM correction WHERE resolution IS NULL AND round_id = $1',
    [roundId],
  );
  return rows[0];
}

// Analyse C1: nothing waits for the coordinator (not reviewed, approved but not sent, or an open
// coordinator correction), and the round holds nothing moved in from an unresolved or skipped round (004 FR-002):
// checked changes, artists sent on or open agent corrections, which would otherwise close with it and be lost.
// In an automatic round the open corrections outside it are the administrators', so they hold no coordinator.
export async function quiet(client, roundId) {
  const { rows } = await client.query(
    `SELECT NOT EXISTS (SELECT 1 FROM show_change c JOIN show s ON s.id = c.show_id
                        WHERE c.sent_to_agent_at IS NULL AND ${inRound('c', 's')})
        AND NOT EXISTS (SELECT 1 FROM correction WHERE resolution IS NULL
                          AND (round_id = $1 OR (round_id IS NULL AND NOT (SELECT automatic FROM review_round WHERE id = $1))))
        AND NOT EXISTS (SELECT 1 FROM show_change WHERE round_id = $1)
        AND NOT EXISTS (SELECT 1 FROM round_artist WHERE round_id = $1) AS quiet`,
    [roundId],
  );
  return rows[0].quiet;
}
