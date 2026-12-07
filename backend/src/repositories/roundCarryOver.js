// A sent round left open when the next week's round opens closes as unresolved (003 FR-023)

// Sent round from an earlier week, still open: what is left goes on in the active round (003 FR-023)
export async function unfinishedBefore(client, weekStart) {
  const { rows } = await client.query(
    `SELECT id FROM review_round WHERE outcome IS NULL AND sent_at IS NOT NULL AND week_start < $1 ORDER BY id FOR UPDATE`,
    [weekStart],
  );
  return rows.map((r) => r.id);
}

// 003 FR-023. Changes the agent has not approved go back to approved and unsent, so the active round sends
// them again; what the agent checked, the artists sent on and the open agent corrections move with every
// artist not yet sent to production. Each statement only touches rows of the old round, so it runs once.
export async function carryOver(client, fromId, toId) {
  await client.query(
    'UPDATE show_change SET sent_to_agent_at = NULL, round_id = NULL WHERE round_id = $1 AND agent_approved_at IS NULL',
    [fromId],
  );
  const notProduced = `NOT EXISTS (SELECT 1 FROM round_artist ra WHERE ra.round_id = $1 AND ra.artist_id = st.artist_id AND ra.production_at IS NOT NULL)`;
  await client.query(
    `UPDATE show_change c SET round_id = $2 FROM show s, setup st
     WHERE c.round_id = $1 AND s.id = c.show_id AND st.id = s.setup_id AND ${notProduced}`,
    [fromId, toId],
  );
  await client.query(
    `UPDATE correction c SET round_id = $2 FROM show s, setup st
     WHERE c.round_id = $1 AND c.resolution IS NULL AND s.id = c.show_id AND st.id = s.setup_id AND ${notProduced}`,
    [fromId, toId],
  );
  // Merged, since the artist may already be in the active round (from another unfinished round, or sent to
  // production there). That row is at least as far along as an unproduced one, so it stands.
  await client.query(
    `WITH moved AS (DELETE FROM round_artist WHERE round_id = $1 AND production_at IS NULL RETURNING *)
     INSERT INTO round_artist (round_id, artist_id, released_at, released_by)
     SELECT $2, artist_id, released_at, released_by FROM moved
     ON CONFLICT (round_id, artist_id) DO NOTHING`,
    [fromId, toId],
  );
}
