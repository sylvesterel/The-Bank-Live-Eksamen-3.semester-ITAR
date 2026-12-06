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
     WHERE m.freelancer_user_id = $1 AND m.requested_at IS NOT NULL AND s.end_date >= $2
     ORDER BY s.start_date, s.time_text, s.id`,
    [freelancerId, today],
  );
  return rows;
}

// The given shows the freelancer may answer (FR-010), row-locked so a removal waits for the answer
export async function answerable(client, freelancerId, showIds) {
  const { rows } = await client.query(
    `SELECT m.show_id AS id FROM show_freelancer m JOIN show s ON s.id = m.show_id
     WHERE m.freelancer_user_id = $1 AND m.show_id = ANY($2) AND m.requested_at IS NOT NULL AND s.presence <> 'cancelled'
     FOR UPDATE OF m`,
    [freelancerId, showIds],
  );
  return rows.map((r) => r.id);
}

// A new answer replaces the last one, and a new decline is unseen again (FR-019)
export async function saveAnswers(client, freelancerId, showIds, answer, reason) {
  await client.query(
    `INSERT INTO show_answer (show_id, freelancer_user_id, answer, reason)
     SELECT unnest($2::bigint[]), $1, $3, $4
     ON CONFLICT (show_id, freelancer_user_id) DO UPDATE
       SET answer = EXCLUDED.answer, reason = EXCLUDED.reason, answered_at = now(), seen_at = NULL, seen_by = NULL`,
    [freelancerId, showIds, answer, reason],
  );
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
