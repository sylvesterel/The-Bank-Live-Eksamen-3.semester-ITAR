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
