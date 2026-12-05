// Values are stored as parsed by fields.js; the service turns them into display text
const SELECT_CORRECTION = `
  SELECT c.id, c.show_id AS "showId", c.field_key AS field, c.systemone_value AS "systemoneValue",
         c.corrected_value AS "correctedValue",
         CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name) END AS "createdBy",
         c.created_at AS "createdAt", c.applied_at IS NOT NULL AS applied, c.resolution,
         c.reject_reason AS "rejectReason"
  FROM correction c
  LEFT JOIN app_user u ON u.id = c.created_by`;

// Open ones first, then the newest, so the show page leads with what still needs doing
export async function forShow(client, showId) {
  const { rows } = await client.query(
    `${SELECT_CORRECTION} WHERE c.show_id = $1 ORDER BY c.resolution IS NOT NULL, c.created_at DESC, c.id DESC`,
    [showId],
  );
  return rows;
}
