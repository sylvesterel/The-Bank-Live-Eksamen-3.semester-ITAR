// Links in staffing mails (003 FR-028). Looked up by the token's hash only, never by id from input.

export async function insert(client, { tokenHash, freelancerId, showIds, expiresAt }) {
  const { rows } = await client.query(
    'INSERT INTO answer_link (token_hash, freelancer_user_id, expires_at) VALUES ($1, $2, $3) RETURNING id',
    [tokenHash, freelancerId, expiresAt],
  );
  await client.query('INSERT INTO answer_link_show (link_id, show_id) SELECT $1, unnest($2::bigint[])', [rows[0].id, showIds]);
}

// Also a used or expired link, so the freelancer is told why it no longer works
export async function find(client, tokenHash) {
  const { rows } = await client.query(
    `SELECT l.id, l.freelancer_user_id AS "freelancerId", u.name, l.expires_at AS "expiresAt", l.used_at AS "usedAt",
            l.replaced_at AS "replacedAt", u.is_active AS "isActive"
     FROM answer_link l JOIN app_user u ON u.id = l.freelancer_user_id
     WHERE l.token_hash = $1`,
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

// FR-028: a link ends when an answer to one of its shows is registered, whichever way it came (the link, "Mine
// shows" or an employee's "Kan"), since the link answers all its shows at once. Called by every write of an
// answer, under the freelancer's lock.
export async function endFor(client, freelancerId, showIds) {
  await client.query(
    `UPDATE answer_link l SET used_at = now()
     WHERE l.freelancer_user_id = $1 AND l.used_at IS NULL AND l.replaced_at IS NULL
       AND EXISTS (SELECT 1 FROM answer_link_show ls WHERE ls.link_id = l.id AND ls.show_id = ANY($2))`,
    [freelancerId, showIds],
  );
}
