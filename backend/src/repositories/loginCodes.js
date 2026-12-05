export async function insert(client, freelancerId, codeHash) {
  await client.query('INSERT INTO login_code (freelancer_user_id, code_hash) VALUES ($1, $2)', [
    freelancerId,
    codeHash,
  ]);
}

// Serializes code requests per freelancer, so parallel requests cannot slip past the request limit
export async function lockFreelancer(client, freelancerId) {
  await client.query('SELECT 1 FROM freelancer WHERE user_id = $1 FOR UPDATE', [freelancerId]);
}

// Locked so parallel guesses are counted one at a time and cannot exceed the attempt limit
export async function latestForUpdate(client, freelancerId) {
  const { rows } = await client.query(
    `SELECT id, code_hash AS "codeHash", failed_attempts AS "failedAttempts", used_at AS "usedAt",
            extract(epoch FROM now() - created_at)::float8 AS "ageSeconds"
     FROM login_code
     WHERE freelancer_user_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT 1
     FOR UPDATE`,
    [freelancerId],
  );
  return rows[0] ?? null;
}

export async function countSince(client, freelancerId, minutes) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM login_code
     WHERE freelancer_user_id = $1 AND created_at > now() - make_interval(mins => $2)`,
    [freelancerId, minutes],
  );
  return rows[0].n;
}

export async function incrementFailed(client, id) {
  await client.query('UPDATE login_code SET failed_attempts = failed_attempts + 1 WHERE id = $1', [id]);
}

export async function markUsed(client, id) {
  await client.query('UPDATE login_code SET used_at = now() WHERE id = $1', [id]);
}

export async function deleteOlderThan(client, freelancerId, hours) {
  await client.query(
    `DELETE FROM login_code
     WHERE freelancer_user_id = $1 AND created_at < now() - make_interval(hours => $2)`,
    [freelancerId, hours],
  );
}
