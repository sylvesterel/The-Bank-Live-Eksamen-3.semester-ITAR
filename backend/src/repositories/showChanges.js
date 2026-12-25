// A show taken out of the round keeps its unsent changes out of every round: they make no artist pending,
// hold no step and are never sent. What was sent before goes on. Built from the caller's aliases.
export const inRound = (change, show) => `(${change}.sent_to_agent_at IS NOT NULL OR ${show}.send_excluded_at IS NULL)`;

// Only changes the agent has not approved; approved ones are history and never touched again
const CONFLICT = 'ON CONFLICT (show_id, kind, field_key) WHERE agent_approved_at IS NULL';
// FR-014: a change that moves again goes back to the coordinator, even if it was sent to the agent;
// it then leaves the round it was sent in, so it no longer holds that round's step 5 (analyse C2)
const RESET = 'coordinator_approved_at = NULL, coordinator_approved_by = NULL, sent_to_agent_at = NULL, round_id = NULL';

export async function pendingFor(client, showIds) {
  const { rows } = await client.query(
    `SELECT show_id AS "showId", kind, field_key AS field, old_value AS "oldValue"
     FROM show_change WHERE show_id = ANY($1) AND agent_approved_at IS NULL`,
    [showIds],
  );
  return rows;
}

// old_value is kept on conflict, so it stays the last approved value
export async function upsertChanged(client, { showId, importId, field, oldValue, newValue }) {
  await client.query(
    `INSERT INTO show_change (show_id, import_id, kind, field_key, old_value, new_value)
     VALUES ($1, $2, 'changed', $3, $4, $5)
     ${CONFLICT} DO UPDATE SET import_id = EXCLUDED.import_id, new_value = EXCLUDED.new_value, ${RESET}`,
    [showId, importId, field, oldValue, newValue],
  );
}

// new, missing and returned; an existing one is reset, since the show it covers has changed
export async function upsertKind(client, { showId, importId, kind }) {
  await client.query(
    `INSERT INTO show_change (show_id, import_id, kind) VALUES ($1, $2, $3)
     ${CONFLICT} DO UPDATE SET import_id = EXCLUDED.import_id, ${RESET}`,
    [showId, importId, kind],
  );
}

export async function deletePending(client, showId, kind, field = null) {
  await client.query(
    `DELETE FROM show_change
     WHERE show_id = $1 AND kind = $2 AND field_key IS NOT DISTINCT FROM $3 AND agent_approved_at IS NULL`,
    [showId, kind, field],
  );
}

// A restarted round reviews everything again; what was sent belongs to its round's check-up
export async function clearUnsentApprovals(client) {
  await client.query(
    `UPDATE show_change SET coordinator_approved_at = NULL, coordinator_approved_by = NULL
     WHERE sent_to_agent_at IS NULL AND coordinator_approved_at IS NOT NULL`,
  );
}

// What the round's coordinator has not approved. version names the newest import among it, so an approval can tell
// whether a change came after the coordinator looked; null when nothing waits.
export async function awaitingCoordinator(client) {
  const { rows } = await client.query(
    `SELECT COALESCE(array_agg(DISTINCT c.show_id), '{}') AS "showIds", max(c.import_id) AS version
     FROM show_change c JOIN show s ON s.id = c.show_id
     WHERE c.coordinator_approved_at IS NULL AND ${inRound('c', 's')}`,
  );
  return rows[0];
}

// What is collected for the next send. urgent: the shows that play before the given date (none without one).
export async function unsentSummary(client, today, before) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS changes, count(DISTINCT s.id)::int AS shows, count(DISTINCT st.artist_id)::int AS artists,
            count(DISTINCT s.id) FILTER (WHERE s.start_date >= $1::date AND s.start_date < $2::date)::int AS urgent
     FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
     WHERE c.sent_to_agent_at IS NULL AND ${inRound('c', 's')}`,
    [today, before],
  );
  return rows[0];
}

// Fixed SQL per stage, never built from input. The agent stage only reaches sent changes, so an
// agent never approves what the coordinator has not seen (FR-015).
const STAGES = {
  coordinator: {
    pending: 'c.coordinator_approved_at IS NULL',
    set: 'coordinator_approved_at = now(), coordinator_approved_by = $3',
  },
  agent: {
    pending: 'c.sent_to_agent_at IS NOT NULL AND c.agent_approved_at IS NULL',
    set: 'agent_approved_at = now(), agent_approved_by = $3',
  },
};

// Row locks: a second approval waits, then finds the rows no longer pending and skips them
export async function approve(client, { stage, showIds = null, artistId = null, actorUserId }) {
  const { pending, set } = STAGES[stage];
  const { rows } = await client.query(
    `WITH locked AS (
       SELECT c.id FROM show_change c
       JOIN show s ON s.id = c.show_id
       JOIN setup st ON st.id = s.setup_id
       WHERE ${pending}
         AND ($1::bigint[] IS NULL OR c.show_id = ANY($1))
         AND ($2::bigint IS NULL OR st.artist_id = $2)
       FOR UPDATE OF c
     )
     UPDATE show_change SET ${set} FROM locked WHERE show_change.id = locked.id
     RETURNING show_change.id, show_change.show_id AS "showId", show_change.kind, show_change.round_id AS "roundId"`,
    [showIds, artistId, actorUserId],
  );
  return rows;
}

// FR-024: an artist is ready when nothing of theirs awaits the coordinator. Open corrections stand on the
// show already and are fixed in SystemOne in parallel (BPMN). The row locks make a concurrent approval
// wait for the send. One rule for what the round offers and what a send sends (005 research §1).
const READY = `
  pending AS (
    SELECT c.id, c.coordinator_approved_at, c.sent_to_agent_at, st.artist_id
    FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
    WHERE c.agent_approved_at IS NULL AND ${inRound('c', 's')}
    FOR UPDATE OF c
  ), ready AS (
    SELECT artist_id FROM pending
    GROUP BY artist_id
    HAVING bool_and(coordinator_approved_at IS NOT NULL) AND bool_or(sent_to_agent_at IS NULL)
  )`;

// The ready artists with their active agent (null without one), so a send can pick one agent's (005 FR-002)
export async function readyArtists(client) {
  const { rows } = await client.query(
    `WITH ${READY}
     SELECT r.artist_id AS "artistId", ag.id AS "agentId"
     FROM ready r JOIN artist a ON a.id = r.artist_id
     LEFT JOIN app_user ag ON ag.id = a.agent_user_id AND ag.is_active`,
  );
  return rows;
}

// Sends the given artists if they are ready; returns those whose changes were sent in roundId. A change sent
// again goes to the agent, whoever took over the check-up it was in before (005 FR-008).
export async function sendReady(client, roundId, artistIds) {
  const { rows } = await client.query(
    `WITH ${READY}
     UPDATE show_change c SET sent_to_agent_at = now(), round_id = $1, checkup_by = NULL
     FROM pending p JOIN ready r USING (artist_id)
     WHERE c.id = p.id AND p.sent_to_agent_at IS NULL AND p.artist_id = ANY($2)
     RETURNING p.artist_id AS "artistId"`,
    [roundId, artistIds],
  );
  return [...new Set(rows.map((r) => r.artistId))];
}

// 005 FR-006: the check-up is the artist's sent, unapproved changes, so the takeover ends with them (research §3).
// false when the artist has no open check-up.
export async function takeOver(client, artistId, userId) {
  const { rowCount } = await client.query(
    `UPDATE show_change c SET checkup_by = $2
     FROM show s JOIN setup st ON st.id = s.setup_id
     WHERE s.id = c.show_id AND st.artist_id = $1 AND c.sent_to_agent_at IS NOT NULL AND c.agent_approved_at IS NULL`,
    [artistId, userId],
  );
  return rowCount > 0;
}

// One open check-up per artist (FR-025): its due date counts from the oldest send the agent has not
// approved, so later sends do not extend it. A deactivated agent counts as none (FR-023), and so does a
// deactivated employee who took it over (005 FR-007).
export async function openCheckups(client, artistId = null) {
  const { rows } = await client.query(
    `SELECT a.id, a.name, min(c.sent_to_agent_at) AS "oldestSentAt", count(*)::int AS changes,
            CASE WHEN ag.id IS NULL THEN NULL ELSE json_build_object('id', ag.id, 'name', ag.name) END AS agent,
            (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u
             WHERE u.id = max(c.checkup_by) AND u.is_active) AS "takenBy"
     FROM show_change c
     JOIN show s ON s.id = c.show_id
     JOIN setup st ON st.id = s.setup_id
     JOIN artist a ON a.id = st.artist_id
     LEFT JOIN app_user ag ON ag.id = a.agent_user_id AND ag.is_active
     WHERE c.sent_to_agent_at IS NOT NULL AND c.agent_approved_at IS NULL AND ($1::bigint IS NULL OR a.id = $1)
     GROUP BY a.id, ag.id
     ORDER BY a.name, a.id`,
    [artistId],
  );
  return rows;
}

// The artist is checked in the round once the agent has approved all it sent them (FR-026)
export async function checkedInRound(client, artistId, roundId) {
  const { rows } = await client.query(
    `SELECT NOT EXISTS (
       SELECT 1 FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
       WHERE st.artist_id = $1 AND c.round_id = $2 AND c.agent_approved_at IS NULL
     ) AS checked`,
    [artistId, roundId],
  );
  return rows[0].checked;
}

// An agent-approved change the agent may still correct: its round is open, and the coordinator has
// not sent the artist on in it (step 5). Built from the caller's own aliases, never from input.
export const correctableAfterCheck = (change, artistId) => `EXISTS (
  SELECT 1 FROM review_round r WHERE r.id = ${change}.round_id AND r.outcome IS NULL
    AND NOT EXISTS (SELECT 1 FROM round_artist ra WHERE ra.round_id = r.id AND ra.artist_id = ${artistId}))`;

// An open check-up: changes sent to the agent and not yet approved by them (FR-018), or approved and
// still correctable. Its round is the agent correction's (analyse C3); a show sent in two rounds
// belongs to the newer.
export async function checkupRound(client, showId) {
  const { rows } = await client.query(
    `SELECT count(*) > 0 AS open, max(c.round_id) AS "roundId", max(st.artist_id) AS "artistId"
     FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
     WHERE c.show_id = $1 AND c.sent_to_agent_at IS NOT NULL
       AND (c.agent_approved_at IS NULL OR ${correctableAfterCheck('c', 'st.artist_id')})`,
    [showId],
  );
  return rows[0];
}

// The show is in the round's review: a change of it waits for the coordinator, as the review lists it. With an open
// check-up (checkupRound) these are the only places a show may be corrected, so no correction reaches a show
// outside the week's round.
export async function inReview(client, showId) {
  const { rows } = await client.query(
    `SELECT EXISTS (SELECT 1 FROM show_change c JOIN show s ON s.id = c.show_id
       WHERE c.show_id = $1 AND c.coordinator_approved_at IS NULL AND c.agent_approved_at IS NULL AND ${inRound('c', 's')}) AS "inReview"`,
    [showId],
  );
  return rows[0].inReview;
}

// Whether the correction's round is still open; a closed one (done, skipped, unresolved) has no agent waiting
const ROUND_OPEN = (p) => `EXISTS (SELECT 1 FROM review_round r WHERE r.id = ${p} AND r.outcome IS NULL)`;

// Analyse H3: a rejected agent correction goes back to the agent as a sent change. One the agent has
// not approved carries the field already (its own "changed", or a "new" or "returned" that absorbs
// it); otherwise a change from the corrected value back to SystemOne's, on the show's latest import.
// 004 FR-002: when the correction's round is closed, the change is approved and not sent instead, so the next
// round sends it, and no agent gets a check-up in a round that is over.
export async function resend(client, { showId, field, oldValue, newValue, roundId, actorUserId }) {
  const { rowCount } = await client.query(
    `UPDATE show_change SET
       coordinator_approved_by = CASE WHEN coordinator_approved_at IS NULL THEN $3 ELSE coordinator_approved_by END,
       coordinator_approved_at = COALESCE(coordinator_approved_at, now()),
       sent_to_agent_at = CASE WHEN ${ROUND_OPEN('$4')} THEN COALESCE(sent_to_agent_at, now()) ELSE sent_to_agent_at END,
       round_id = CASE WHEN ${ROUND_OPEN('$4')} THEN $4 ELSE round_id END
     WHERE show_id = $1 AND agent_approved_at IS NULL AND (kind IN ('new', 'returned') OR field_key = $2)`,
    [showId, field, actorUserId, roundId],
  );
  if (rowCount) return;
  await client.query(
    `INSERT INTO show_change (show_id, import_id, kind, field_key, old_value, new_value,
                              coordinator_approved_at, coordinator_approved_by, sent_to_agent_at, round_id)
     SELECT $1, max(import_id), 'changed', $2, $3, $4, now(), $5,
            CASE WHEN ${ROUND_OPEN('$6')} THEN now() END, CASE WHEN ${ROUND_OPEN('$6')} THEN $6::bigint END
     FROM show_change WHERE show_id = $1`,
    [showId, field, oldValue, newValue, actorUserId, roundId],
  );
}
