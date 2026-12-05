// One Member shape (openapi.yaml) for a setup's and a show's freelancers; table is a fixed name, never input
export const selectMember = (table) => `
  SELECT u.id AS "freelancerId", u.name, u.email, f.phone, m.relation, u.is_active AS "isActive"
  FROM ${table} m
  JOIN app_user u ON u.id = m.freelancer_user_id
  JOIN freelancer f ON f.user_id = u.id`;

export const SELECT_MEMBER = selectMember('setup_member');

const SELECT_SETUP = `
  SELECT s.id, s.artist_id AS "artistId", a.name AS "artistName", s.name,
         s.systemone_name AS "systemoneName"
  FROM setup s
  JOIN artist a ON a.id = s.artist_id`;

export async function insert(client, { artistId, name, systemoneName }) {
  const { rows } = await client.query(
    'INSERT INTO setup (artist_id, name, systemone_name) VALUES ($1, $2, $3) RETURNING id',
    [artistId, name, systemoneName],
  );
  return rows[0].id;
}

export async function findById(client, id) {
  const { rows } = await client.query(`${SELECT_SETUP} WHERE s.id = $1`, [id]);
  return rows[0] ?? null;
}

// All setups of the named artists, so the import can also spot a name clash under another SystemOne name
export async function findByArtistNames(client, artistNames) {
  const { rows } = await client.query(`${SELECT_SETUP} WHERE a.name = ANY($1)`, [artistNames]);
  return rows;
}

export async function findMember(client, setupId, freelancerId) {
  const { rows } = await client.query(
    `${SELECT_MEMBER} WHERE m.setup_id = $1 AND m.freelancer_user_id = $2`,
    [setupId, freelancerId],
  );
  return rows[0] ?? null;
}

export async function addMember(client, setupId, freelancerId, relation) {
  await client.query(
    'INSERT INTO setup_member (setup_id, freelancer_user_id, relation) VALUES ($1, $2, $3)',
    [setupId, freelancerId, relation],
  );
}

export async function updateRelation(client, setupId, freelancerId, relation) {
  const { rowCount } = await client.query(
    'UPDATE setup_member SET relation = $3 WHERE setup_id = $1 AND freelancer_user_id = $2',
    [setupId, freelancerId, relation],
  );
  return rowCount === 1;
}

export async function removeMember(client, setupId, freelancerId) {
  const { rowCount } = await client.query(
    'DELETE FROM setup_member WHERE setup_id = $1 AND freelancer_user_id = $2',
    [setupId, freelancerId],
  );
  return rowCount === 1;
}

export async function membersOf(client, setupIds) {
  const { rows } = await client.query(
    `SELECT m.setup_id AS "setupId", m.freelancer_user_id AS "freelancerId", u.email, u.name, m.relation
     FROM setup_member m
     JOIN app_user u ON u.id = m.freelancer_user_id
     WHERE m.setup_id = ANY($1)`,
    [setupIds],
  );
  return rows;
}

// Case-insensitive, so the import can refuse a name that differs only in case (FR-004)
export async function findBySystemoneNames(client, names) {
  const { rows } = await client.query(
    `${SELECT_SETUP} WHERE lower(s.systemone_name) = ANY(SELECT lower(n) FROM unnest($1::text[]) n)`,
    [names],
  );
  return rows;
}
