export async function insert(client, tokenHash, userId) {
  await client.query('INSERT INTO session (token_hash, user_id) VALUES ($1, $2)', [tokenHash, userId]);
}

// One query, so a deactivated user is rejected on the very next request (FR-014)
export async function findValid(client, tokenHash, idleHours) {
  const { rows } = await client.query(
    `SELECT s.id AS "sessionId", u.id AS "userId", u.kind, r.key AS role,
            s.last_seen_at AS "lastSeenAt"
     FROM session s
     JOIN app_user u ON u.id = s.user_id
     LEFT JOIN employee e ON e.user_id = u.id
     LEFT JOIN role r ON r.id = e.role_id
     WHERE s.token_hash = $1
       AND u.is_active
       AND s.last_seen_at > now() - make_interval(hours => $2)`,
    [tokenHash, idleHours],
  );
  return rows[0] ?? null;
}

export async function touch(client, sessionId) {
  await client.query('UPDATE session SET last_seen_at = now() WHERE id = $1', [sessionId]);
}

export async function deleteByToken(client, tokenHash) {
  await client.query('DELETE FROM session WHERE token_hash = $1', [tokenHash]);
}

export async function deleteByUser(client, userId) {
  await client.query('DELETE FROM session WHERE user_id = $1', [userId]);
}
