// At most one task is open (unique index in 003_shows.sql), so this closes that one or none
export async function closeOpen(client, outcome, actorUserId) {
  await client.query(
    'UPDATE monday_task SET outcome = $1, closed_by = $2, closed_at = now() WHERE outcome IS NULL',
    [outcome, actorUserId],
  );
}
