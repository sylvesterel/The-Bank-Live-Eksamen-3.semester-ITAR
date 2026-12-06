// Links in staffing mails (003 FR-028). Looked up by the token's hash only, never by id from input.

export async function insert(client, { tokenHash, freelancerId, showIds, expiresAt }) {
  const { rows } = await client.query(
    'INSERT INTO answer_link (token_hash, freelancer_user_id, expires_at) VALUES ($1, $2, $3) RETURNING id',
    [tokenHash, freelancerId, expiresAt],
  );
  await client.query('INSERT INTO answer_link_show (link_id, show_id) SELECT $1, unnest($2::bigint[])', [rows[0].id, showIds]);
}

// Also a used or expired link, so the freelancer is told why it no longer works. lock waits for an answer
// on the same link, so it is registered once.
export async function find(client, tokenHash, { lock = false } = {}) {
  const { rows } = await client.query(
    `SELECT l.id, l.freelancer_user_id AS "freelancerId", u.name, l.expires_at AS "expiresAt", l.used_at AS "usedAt",
            l.replaced_at AS "replacedAt", u.is_active AS "isActive"
     FROM answer_link l JOIN app_user u ON u.id = l.freelancer_user_id
     WHERE l.token_hash = $1 ${lock ? 'FOR UPDATE OF l' : ''}`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

// Only one link per freelancer works at a time: the newest mail's
export async function replaceFor(client, freelancerId) {
  await client.query(
    'UPDATE answer_link SET replaced_at = now() WHERE freelancer_user_id = $1 AND used_at IS NULL AND replaced_at IS NULL',
    [freelancerId],
  );
}

export async function showIds(client, linkId) {
  const { rows } = await client.query('SELECT show_id AS id FROM answer_link_show WHERE link_id = $1', [linkId]);
  return rows.map((r) => r.id);
}

export async function markUsed(client, linkId) {
  await client.query('UPDATE answer_link SET used_at = now() WHERE id = $1', [linkId]);
}
