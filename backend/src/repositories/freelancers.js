import { likePattern, page, TOTAL } from './paging.js';

// extra is a fixed column list from this file, never input
const selectFreelancer = (extra = '') => `
  SELECT ${extra} u.id, u.name, u.email, f.phone, u.is_active AS "isActive", u.created_at AS "createdAt",
         COALESCE((
           SELECT json_agg(x ORDER BY x."systemoneName") FROM (
             SELECT s.id AS "setupId", s.artist_id AS "artistId",
                    s.systemone_name AS "systemoneName", m.relation
             FROM setup_member m JOIN setup s ON s.id = m.setup_id
             WHERE m.freelancer_user_id = u.id
           ) x
         ), '[]') AS setups
  FROM freelancer f
  JOIN app_user u ON u.id = f.user_id`;

// FR-010, FR-011: isActive null for all
export async function list(client, { q = null, isActive = null, limit, offset }) {
  const { rows } = await client.query(
    `${selectFreelancer(`${TOTAL},`)}
     WHERE ($1::text IS NULL OR u.name ILIKE $1 OR u.email ILIKE $1 OR f.phone ILIKE $1)
       AND ($2::boolean IS NULL OR u.is_active = $2)
     ORDER BY u.name, u.id LIMIT $3 OFFSET $4`,
    [likePattern(q), isActive, limit, offset],
  );
  return page(rows);
}

export async function findById(client, id) {
  const { rows } = await client.query(`${selectFreelancer()} WHERE u.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function insert(client, { name, email, phone }) {
  const { rows } = await client.query(
    `WITH u AS (
       INSERT INTO app_user (kind, email, name) VALUES ('freelancer', $1, $2) RETURNING id
     )
     INSERT INTO freelancer (user_id, phone) SELECT id, $3 FROM u
     RETURNING user_id AS id`,
    [email, name, phone],
  );
  return rows[0].id;
}

export async function update(client, id, { name, email, phone }) {
  await client.query(
    'UPDATE app_user SET name = COALESCE($2, name), email = COALESCE($3, email) WHERE id = $1',
    [id, name ?? null, email ?? null],
  );
  await client.query('UPDATE freelancer SET phone = COALESCE($2, phone) WHERE user_id = $1', [
    id,
    phone ?? null,
  ]);
}

// Cascades to freelancer, session and login_code; security_event references become NULL (FR-023)
export async function remove(client, id) {
  const { rowCount } = await client.query(
    "DELETE FROM app_user WHERE id = $1 AND kind = 'freelancer'",
    [id],
  );
  return rowCount === 1;
}

// Serializes the writes for one freelancer: code requests (so parallel ones cannot slip past the request
// limit), answers and answer links. Taken before anything else of theirs, so every flow locks in one order.
export async function lock(client, freelancerId) {
  await client.query('SELECT 1 FROM freelancer WHERE user_id = $1 FOR UPDATE', [freelancerId]);
}
