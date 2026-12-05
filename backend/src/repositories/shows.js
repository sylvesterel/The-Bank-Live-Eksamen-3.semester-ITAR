// Aliased to the field keys of shows/fields.js, so a show and a parsed row compare key by key.
// Dates and amounts come back as text: no time zone shifts and no floats.
const SELECT_SHOW = `
  SELECT s.id, a.name AS "artistName", s.presence, st.systemone_name AS setup, s.venue, s.city,
         s.start_date::text AS start_date, s.end_date::text AS end_date, s.time_text, s.set_length,
         s.setup_text, s.notes, s.stage, s.systemone_status, s.fee::text AS fee,
         s.breakeven::text AS breakeven, s.currency, s.visibility
  FROM show s
  JOIN setup st ON st.id = s.setup_id
  JOIN artist a ON a.id = st.artist_id`;

// Every coming show, not only the file's artists, since a show missing from the extract is a
// change too (FR-012). Past shows only for the file's artists on the file's dates (FR-007).
export async function candidatesForArtists(client, artistNames, dates, today) {
  const { rows } = await client.query(
    `${SELECT_SHOW}
     WHERE s.start_date >= $3 OR (a.name = ANY($1) AND s.start_date = ANY($2::date[]))
     ORDER BY s.id`,
    [artistNames, dates, today],
  );
  return rows;
}

const params = (v) => [v.setupId, v.venue, v.city, v.start_date, v.end_date, v.time_text, v.set_length,
  v.setup_text, v.notes, v.stage, v.systemone_status, v.fee, v.breakeven, v.currency, v.visibility];

export async function insert(client, values) {
  const { rows } = await client.query(
    `INSERT INTO show (setup_id, venue, city, start_date, end_date, time_text, set_length, setup_text,
                       notes, stage, systemone_status, fee, breakeven, currency, visibility)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING id`,
    params(values),
  );
  return rows[0].id;
}

// Writes every field: the extract is the whole truth for the show (constitution I)
export async function updateFields(client, id, values) {
  await client.query(
    `UPDATE show SET setup_id = $1, venue = $2, city = $3, start_date = $4, end_date = $5, time_text = $6,
       set_length = $7, setup_text = $8, notes = $9, stage = $10, systemone_status = $11, fee = $12,
       breakeven = $13, currency = $14, visibility = $15
     WHERE id = $16`,
    [...params(values), id],
  );
}

export async function setPresence(client, id, presence) {
  await client.query('UPDATE show SET presence = $2 WHERE id = $1', [id, presence]);
}

export async function insertImport(client, importedBy) {
  const { rows } = await client.query('INSERT INTO show_import (imported_by) VALUES ($1) RETURNING id', [importedBy]);
  return rows[0].id;
}
