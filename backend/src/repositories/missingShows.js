const OPEN = 'm.resolution IS NULL';

// In the order of the tour plan, like "Ret i SystemOne"; with artistId only that artist's (006 FR-007)
export async function listOpen(client, artistId = null) {
  const { rows } = await client.query(
    `SELECT m.id, json_build_object('id', a.id, 'name', a.name) AS artist, m.start_date::text AS "startDate",
            m.venue, m.city, m.note, m.created_at AS "createdAt",
            CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name) END AS "createdBy"
     FROM missing_show m
     JOIN artist a ON a.id = m.artist_id
     LEFT JOIN app_user u ON u.id = m.created_by
     WHERE ${OPEN} AND ($1::bigint IS NULL OR m.artist_id = $1)
     ORDER BY m.start_date, m.id`,
    [artistId],
  );
  return rows;
}

export async function openSummary(client) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS count, min(m.created_at) AS "oldestCreatedAt" FROM missing_show m WHERE ${OPEN}`,
  );
  return rows[0];
}

export async function insert(client, { artistId, startDate, venue, city, note, createdBy }) {
  const { rows } = await client.query(
    `INSERT INTO missing_show (artist_id, start_date, venue, city, note, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [artistId, startDate, venue, city, note, createdBy],
  );
  return rows[0].id;
}

// Only open ones, so a repeated click closes nothing twice
export async function close(client, id, actorUserId) {
  const { rowCount } = await client.query(
    `UPDATE missing_show m SET resolution = 'cancelled', resolved_by = $2, resolved_at = now() WHERE m.id = $1 AND ${OPEN}`,
    [id, actorUserId],
  );
  return rowCount > 0;
}

// The import's new shows close the reports with their artist and start date
export async function resolveByShows(client, showIds, actorUserId) {
  await client.query(
    `UPDATE missing_show m SET resolution = 'import', resolved_by = $2, resolved_at = now()
     FROM show s JOIN setup st ON st.id = s.setup_id
     WHERE s.id = ANY($1) AND m.artist_id = st.artist_id AND m.start_date = s.start_date AND ${OPEN}`,
    [showIds, actorUserId],
  );
}
