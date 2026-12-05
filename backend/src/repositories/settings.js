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

// Who answers for the coordinator's work: the coordinator, or without one every active administrator
export async function responsibleEmails(client) {
  const { rows } = await client.query(
    `WITH c AS (
       SELECT u.email FROM app_setting s JOIN app_user u ON u.id = s.responsible_coordinator_user_id AND u.is_active
     )
     SELECT email FROM c
     UNION ALL
     SELECT u.email FROM employee e JOIN app_user u ON u.id = e.user_id JOIN role r ON r.id = e.role_id
     WHERE r.key = 'admin' AND u.is_active AND NOT EXISTS (SELECT 1 FROM c)`,
  );
  return rows.map((r) => r.email);
}
