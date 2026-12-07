// What a round leaves unfinished goes on in the active round: a sent round left open when the next week's round
// opens (003 FR-023), and a skipped round (004 FR-002)

// Rounds whose rest has not moved yet; never the active round itself
export async function unfinished(client, active) {
  const { rows } = await client.query(
    `SELECT id FROM review_round
     WHERE id <> $1 AND carried_at IS NULL
       AND ((outcome IS NULL AND sent_at IS NOT NULL AND week_start < $2) OR outcome = 'skipped')
     ORDER BY id FOR UPDATE`,
    [active.id, active.weekStart],
  );
  return rows.map((r) => r.id);
}

// Changes the agent has not approved go back to approved and unsent, so the next round sends them again and no
// agent works on a round that is over
export async function resetUnchecked(client, roundId) {
  await client.query(
    'UPDATE show_change SET sent_to_agent_at = NULL, round_id = NULL WHERE round_id = $1 AND agent_approved_at IS NULL',
    [roundId],
  );
}

// 003 FR-023. What the agent checked, the artists sent on and the open agent corrections move with every artist not
// yet sent to production. Each statement only touches rows of the old round, so it runs once.
export async function carryOver(client, fromId, toId) {
  await resetUnchecked(client, fromId);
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
     INSERT INTO round_artist (round_id, artist_id, released_at, released_by, moved_from)
     SELECT $2, artist_id, released_at, released_by, COALESCE(moved_from, $1) FROM moved
     ON CONFLICT (round_id, artist_id) DO NOTHING`,
    [fromId, toId],
  );
  await client.query('UPDATE review_round SET carried_at = now() WHERE id = $1', [fromId]);
}
