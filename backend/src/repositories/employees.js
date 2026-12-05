import { setActive } from './users.js';

// One statement: an unknown role key makes role_id NULL, which fails the whole insert
export async function insert(client, { name, email, roleKey }) {
  const { rows } = await client.query(
    `WITH u AS (
       INSERT INTO app_user (kind, email, name) VALUES ('employee', $1, $2) RETURNING id
     )
     INSERT INTO employee (user_id, role_id)
     SELECT u.id, (SELECT id FROM role WHERE key = $3) FROM u
     RETURNING user_id AS id`,
    [email, name, roleKey],
  );
  return rows[0].id;
}

export async function findByEmail(client, email) {
  const { rows } = await client.query(
    'SELECT id AS "userId", kind, is_active AS "isActive" FROM app_user WHERE email = $1',
    [email],
  );
  return rows[0] ?? null;
}

export async function hasActiveAdmin(client) {
  const { rows } = await client.query(
    `SELECT EXISTS (
       SELECT 1 FROM employee e
       JOIN app_user u ON u.id = e.user_id
       JOIN role r ON r.id = e.role_id
       WHERE r.key = 'admin' AND u.is_active
     ) AS found`,
  );
  return rows[0].found;
}

export async function makeActiveAdmin(client, userId) {
  await setActive(client, userId, true);
  await client.query(
    "UPDATE employee SET role_id = (SELECT id FROM role WHERE key = 'admin') WHERE user_id = $1",
    [userId],
  );
}

const SELECT_EMPLOYEE = `
  SELECT u.id, u.name, u.email, r.key AS role, r.name AS "roleName",
         u.is_active AS "isActive", u.created_at AS "createdAt"
  FROM employee e
  JOIN app_user u ON u.id = e.user_id
  JOIN role r ON r.id = e.role_id`;

export async function list(client) {
  const { rows } = await client.query(`${SELECT_EMPLOYEE} ORDER BY u.name, u.id`);
  return rows;
}

export async function findById(client, id) {
  const { rows } = await client.query(`${SELECT_EMPLOYEE} WHERE u.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function update(client, id, { name, roleKey }) {
  await client.query('UPDATE app_user SET name = COALESCE($2, name) WHERE id = $1', [id, name ?? null]);
  await client.query(
    'UPDATE employee SET role_id = COALESCE((SELECT id FROM role WHERE key = $2), role_id) WHERE user_id = $1',
    [id, roleKey ?? null],
  );
}

export async function lockActiveAdmins(client) {
  const { rows } = await client.query(
    `SELECT e.user_id FROM employee e
     JOIN app_user u ON u.id = e.user_id
     JOIN role r ON r.id = e.role_id
     WHERE r.key = 'admin' AND u.is_active
     FOR UPDATE OF u`,
  );
  return rows.map((r) => r.user_id);
}

// For choosing an agent or coordinator; GET /employees is for administrators only
export async function listActiveOptions(client) {
  const { rows } = await client.query(
    'SELECT u.id, u.name FROM employee e JOIN app_user u ON u.id = e.user_id WHERE u.is_active ORDER BY u.name, u.id',
  );
  return rows;
}
