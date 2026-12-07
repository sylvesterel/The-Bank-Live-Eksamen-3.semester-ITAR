import { endFor as endLinks } from './answerLinks.js';
import { lock as lockFreelancer } from './freelancers.js';
import { ANSWERED, coming, UNSENT } from './staffingRules.js';

// A freelancer's shows and answers (003). The freelancer id always comes from the session, never input.

// FR-009: only shows the freelancer was asked to and is still on, never fee or breakeven
export async function myShows(client, freelancerId, today) {
  const { rows } = await client.query(
    `SELECT s.id, json_build_object('id', ar.id, 'name', ar.name) AS artist, st.name AS "setupName",
            s.start_date::text AS "startDate", s.end_date::text AS "endDate", s.time_text AS "timeText",
            s.venue, s.city, s.set_length AS "setLength", s.stage, s.notes, m.relation,
            s.presence = 'cancelled' AS cancelled, m.requested_at AS "requestedAt",
            a.answer, a.reason, a.answered_at AS "answeredAt"
     FROM show_freelancer m
     JOIN show s ON s.id = m.show_id
     JOIN setup st ON st.id = s.setup_id
     JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
     WHERE m.freelancer_user_id = $1 AND m.requested_at IS NOT NULL AND ${coming('$2')}
     ORDER BY s.start_date, s.time_text, s.id`,
    [freelancerId, today],
  );
  return rows;
}

// FR-028: the shows the freelancer still has to answer, across artists: asked, coming, not cancelled, and no
// answer since the latest request
export async function pendingShowIds(client, freelancerId, today) {
  const { rows } = await client.query(
    `SELECT m.show_id AS id FROM show_freelancer m
     JOIN show s ON s.id = m.show_id
     LEFT JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
     WHERE m.freelancer_user_id = $1 AND m.requested_at IS NOT NULL AND s.presence <> 'cancelled' AND ${coming('$2')}
       AND (a.answered_at IS NULL OR NOT ${ANSWERED})`,
    [freelancerId, today],
  );
  return rows.map((r) => r.id);
}

// The given shows the freelancer may answer (FR-010), row-locked so a removal waits for the answer. The
// freelancer is locked first, as in every write of their answers and links.
export async function answerable(client, freelancerId, showIds) {
  await lockFreelancer(client, freelancerId);
  const { rows } = await client.query(
    `SELECT m.show_id AS id FROM show_freelancer m JOIN show s ON s.id = m.show_id
     WHERE m.freelancer_user_id = $1 AND m.show_id = ANY($2) AND m.requested_at IS NOT NULL AND s.presence <> 'cancelled'
     FOR UPDATE OF m`,
    [freelancerId, showIds],
  );
  return rows.map((r) => r.id);
}

// A new answer replaces the last one, and a new decline is unseen again (FR-019). The same answer and reason
// to the same request is no new answer: it keeps its time and "set", so a repeated decline is never announced
// twice. Returns the shows whose answer is new. The caller has the shows from answerable.
export async function saveAnswers(client, freelancerId, showIds, answer, reason) {
  const { rows } = await client.query(
    `INSERT INTO show_answer AS a (show_id, freelancer_user_id, answer, reason, answered_at)
     SELECT unnest($2::bigint[]), $1, $3, $4, clock_timestamp()
     ON CONFLICT (show_id, freelancer_user_id) DO UPDATE
       SET answer = EXCLUDED.answer, reason = EXCLUDED.reason, answered_at = clock_timestamp(), answered_by = NULL, seen_at = NULL, seen_by = NULL
       WHERE a.answer IS DISTINCT FROM EXCLUDED.answer OR a.reason IS DISTINCT FROM EXCLUDED.reason
          OR NOT EXISTS (SELECT 1 FROM show_freelancer m WHERE m.show_id = a.show_id AND m.freelancer_user_id = a.freelancer_user_id AND ${ANSWERED})
     RETURNING a.show_id AS id`,
    [freelancerId, showIds, answer, reason],
  );
  await endLinks(client, freelancerId, showIds);
  return rows.map((r) => r.id);
}

// FR-027: "Kan" registered by an employee for a freelancer on the show, without asking. A freelancer not asked
// since the show's latest hand-over counts as asked now, so they see the show and are never mailed a question
// for it. false when the freelancer is not on the show.
export async function acceptFor(client, showId, freelancerId, actorUserId) {
  await lockFreelancer(client, freelancerId);
  await client.query(
    `UPDATE show_freelancer m SET requested_at = clock_timestamp() FROM show s
     WHERE s.id = m.show_id AND m.show_id = $1 AND m.freelancer_user_id = $2 AND ${UNSENT}`,
    [showId, freelancerId],
  );
  const { rows } = await client.query(
    `INSERT INTO show_answer (show_id, freelancer_user_id, answer, answered_by, answered_at)
     SELECT show_id, freelancer_user_id, 'accepted', $3, clock_timestamp() FROM show_freelancer WHERE show_id = $1 AND freelancer_user_id = $2
     ON CONFLICT (show_id, freelancer_user_id) DO UPDATE
       SET answer = 'accepted', reason = NULL, answered_at = clock_timestamp(), answered_by = $3, seen_at = NULL, seen_by = NULL
     RETURNING 1`,
    [showId, freelancerId, actorUserId],
  );
  if (rows.length) await endLinks(client, freelancerId, [showId]);
  return rows.length === 1;
}

// What the decline mail needs, per artist with its production manager's address (FR-013)
export async function declineDetails(client, showIds) {
  const { rows } = await client.query(
    `SELECT ar.id AS "artistId", ar.name AS "artistName", p.email AS "productionEmail",
            s.start_date::text AS "startDate", s.end_date::text AS "endDate", s.time_text AS "timeText", s.venue, s.city
     FROM show s JOIN setup st ON st.id = s.setup_id JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN app_user p ON p.id = ar.production_user_id AND p.is_active
     WHERE s.id = ANY($1)
     ORDER BY ar.name, ar.id, s.start_date, s.time_text, s.id`,
    [showIds],
  );
  return rows;
}
