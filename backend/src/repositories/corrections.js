// Values are stored as parsed by fields.js; the service turns them into display text
const SELECT_CORRECTION = `
  SELECT c.id, c.show_id AS "showId", c.field_key AS field, c.systemone_value AS "systemoneValue",
         c.corrected_value AS "correctedValue",
         CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name) END AS "createdBy",
         c.created_at AS "createdAt", CASE WHEN c.round_id IS NULL THEN 'coordinator' ELSE 'agent' END AS kind,
         c.round_id AS "roundId", c.applied_at IS NOT NULL AS applied, c.resolution,
         c.reject_reason AS "rejectReason"
  FROM correction c
  LEFT JOIN app_user u ON u.id = c.created_by`;

const OPEN = 'c.resolution IS NULL';

// Open ones first, then the newest, so the show page leads with what still needs doing
export async function forShow(client, showId) {
  const { rows } = await client.query(
    `${SELECT_CORRECTION} WHERE c.show_id = $1 ORDER BY c.resolution IS NOT NULL, c.created_at DESC, c.id DESC`,
    [showId],
  );
  return rows;
}

export async function findById(client, id) {
  const { rows } = await client.query(`${SELECT_CORRECTION} WHERE c.id = $1`, [id]);
  return rows[0] ?? null;
}

// Leaves out what a round shows: the coordinator's (no round) when the active round is at steps 2-3,
// and agent ones in roundIds (analyse C3). scope is { coordinator, roundIds } from rounds.service.
const OUTSIDE_ROUNDS = 'NOT (c.round_id IS NULL AND $1) AND NOT COALESCE(c.round_id = ANY($2), false)';

// In the order of the tour plan, so the coordinator works through SystemOne show by show. Without a
// scope, every open correction.
export async function listOpen(client, scope = null) {
  const { rows } = await client.query(
    `SELECT x.*,
            json_build_object('id', s.id, 'startDate', s.start_date::text, 'endDate', s.end_date::text, 'venue', s.venue) AS show,
            json_build_object('id', a.id, 'name', a.name) AS artist
     FROM (${SELECT_CORRECTION} WHERE ${OPEN} ${scope ? `AND ${OUTSIDE_ROUNDS}` : ''}) x
     JOIN show s ON s.id = x."showId"
     JOIN setup st ON st.id = s.setup_id
     JOIN artist a ON a.id = st.artist_id
     ORDER BY s.start_date, s.id, x.id`,
    scope ? [scope.coordinator, scope.roundIds] : [],
  );
  return rows;
}

export async function openForShows(client, showIds) {
  const { rows } = await client.query(
    `SELECT c.id, c.show_id AS "showId", c.field_key AS field, c.systemone_value AS "systemoneValue",
            c.corrected_value AS "correctedValue", c.applied_at IS NOT NULL AS applied
     FROM correction c WHERE ${OPEN} AND c.show_id = ANY($1) ORDER BY c.id`,
    [showIds],
  );
  return rows;
}

// What SystemOne needs to be told: the open ones among ids, with the show's id there
export async function openByIds(client, ids) {
  const { rows } = await client.query(
    `SELECT c.show_id AS "showId", c.field_key AS field, c.corrected_value AS "correctedValue", s.systemone_id AS "systemoneId"
     FROM correction c JOIN show s ON s.id = c.show_id WHERE ${OPEN} AND c.id = ANY($1) ORDER BY c.id`,
    [ids],
  );
  return rows;
}

// FR-019: one open correction per field. systemone_value is kept on conflict, since only an import
// may move it, and a rejected agent correction must restore what SystemOne really has. roundId is
// set for an agent's correction only (analyse C3); a new value is news for the coordinator's mail.
export async function upsertOpen(client, { showId, field, systemoneValue, correctedValue, createdBy, applied, roundId = null }) {
  const { rows } = await client.query(
    `INSERT INTO correction (show_id, field_key, systemone_value, corrected_value, created_by, applied_at, round_id)
     VALUES ($1, $2, $3, $4, $5, CASE WHEN $6 THEN now() END, $7)
     ON CONFLICT (show_id, field_key) WHERE resolution IS NULL DO UPDATE SET
       corrected_value = EXCLUDED.corrected_value, created_by = EXCLUDED.created_by,
       created_at = EXCLUDED.created_at, applied_at = EXCLUDED.applied_at, round_id = EXCLUDED.round_id,
       notified_at = NULL
     RETURNING id`,
    [showId, field, systemoneValue, correctedValue, createdBy, applied, roundId],
  );
  return rows[0].id;
}

// Only open ones, so a repeated click resolves nothing twice. "applied" is the state before, which
// tells the service whether the show still needs the corrected value (done) or the old one (rejected).
export async function resolve(client, ids, resolution, actorUserId, reason = null) {
  const { rows } = await client.query(
    `UPDATE correction c SET resolution = $2, resolved_by = $3, resolved_at = now(), reject_reason = $4,
       applied_at = CASE WHEN $2 = 'done' THEN COALESCE(c.applied_at, now()) ELSE c.applied_at END
     WHERE c.id = ANY($1) AND ${OPEN}
     RETURNING c.id, c.show_id AS "showId", c.field_key AS field, c.systemone_value AS "systemoneValue",
               c.corrected_value AS "correctedValue", c.round_id AS "roundId", old.applied_at IS NOT NULL AS applied`,
    [ids, resolution, actorUserId, reason],
  );
  return rows;
}

// SystemOne moved to a third value: the show takes it, so the correction is no longer applied and is
// the coordinator's from now on (FR-021), outside any round (analyse C3)
export async function updateSystemoneValue(client, id, value) {
  await client.query('UPDATE correction SET systemone_value = $2, applied_at = NULL, round_id = NULL WHERE id = $1', [id, value]);
}

// The corrections outside the rounds, for the task "Ret i SystemOne"
export async function openSummary(client, { coordinator, roundIds }) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS corrections, min(c.created_at) AS "oldestCreatedAt" FROM correction c
     WHERE ${OPEN} AND ${OUTSIDE_ROUNDS}`,
    [coordinator, roundIds],
  );
  return rows[0];
}

// Every correction the agents made in the round, whatever became of it. An automatic round cannot close with one open, so
// its history has no other number to show.
export async function countInRound(client, roundId) {
  const { rows } = await client.query('SELECT count(*)::int AS count FROM correction WHERE round_id = $1', [roundId]);
  return rows[0].count;
}

// FR-026, analyse M2: the artist's open agent corrections in the round that no mail has had yet
export async function markNotified(client, artistId, roundId) {
  const { rows } = await client.query(
    `UPDATE correction c SET notified_at = now()
     FROM show s JOIN setup st ON st.id = s.setup_id JOIN artist a ON a.id = st.artist_id
     WHERE s.id = c.show_id AND st.artist_id = $1 AND c.round_id = $2 AND ${OPEN} AND c.notified_at IS NULL
     RETURNING c.field_key AS field, c.systemone_value AS "systemoneValue", c.corrected_value AS "correctedValue",
               s.start_date::text AS "startDate", s.venue, a.name AS "artistName"`,
    [artistId, roundId],
  );
  return rows;
}
