export async function findActiveByEmail(client, email, kind) {
  const { rows } = await client.query(
    'SELECT id FROM app_user WHERE email = $1 AND kind = $2 AND is_active',
    [email, kind],
  );
  return rows[0] ?? null;
}

export async function findMe(client, userId) {
  const { rows } = await client.query(
    `SELECT u.id, u.kind, u.name, u.email, r.key AS role, r.name AS "roleName"
     FROM app_user u
     LEFT JOIN employee e ON e.user_id = u.id
     LEFT JOIN role r ON r.id = e.role_id
     WHERE u.id = $1`,
    [userId],
  );
  const me = rows[0] ?? null;
  // The contract only has role fields for employees, so freelancers get none rather than null
  if (me?.kind === 'freelancer') {
    delete me.role;
    delete me.roleName;
  }
  return me;
}

export async function setActive(client, userId, isActive) {
  await client.query('UPDATE app_user SET is_active = $2 WHERE id = $1', [userId, isActive]);
}

// Every kind, so callers can tell a freelancer to reuse from an employee mail to reject
export async function findByEmails(client, emails) {
  const { rows } = await client.query(
    `SELECT u.id, u.kind, u.email, u.name, f.phone, u.is_active AS "isActive"
     FROM app_user u
     LEFT JOIN freelancer f ON f.user_id = u.id
     WHERE u.email = ANY($1)`,
    [emails],
  );
  return rows;
}
