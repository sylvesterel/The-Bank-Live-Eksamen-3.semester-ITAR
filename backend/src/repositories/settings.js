// A deactivated coordinator counts as none, so their tasks go to the administrators
export async function get(client) {
  const { rows } = await client.query(
    `SELECT u.id, u.name
     FROM app_setting s
     LEFT JOIN app_user u ON u.id = s.responsible_coordinator_user_id AND u.is_active`,
  );
  return { responsibleCoordinator: rows[0]?.id ? rows[0] : null };
}

export async function setCoordinator(client, userId) {
  await client.query('UPDATE app_setting SET responsible_coordinator_user_id = $1', [userId]);
}
