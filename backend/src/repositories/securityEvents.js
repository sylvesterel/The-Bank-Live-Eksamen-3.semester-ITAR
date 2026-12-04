export async function record(client, typeKey, { actorUserId = null, subjectUserId = null } = {}) {
  const { rowCount } = await client.query(
    `INSERT INTO security_event (type_id, actor_user_id, subject_user_id)
     SELECT id, $2, $3 FROM security_event_type WHERE key = $1`,
    [typeKey, actorUserId, subjectUserId],
  );
  // An unknown key would otherwise drop the event silently
  if (rowCount !== 1) throw new Error(`Ukendt sikkerhedshændelse: ${typeKey}`);
}
