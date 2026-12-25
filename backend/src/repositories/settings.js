// A deactivated coordinator counts as none, so their tasks go to the administrators
export async function get(client) {
  const { rows } = await client.query(
    `SELECT CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name) END AS "responsibleCoordinator",
            s.automatic, s.round_interval_weeks AS "roundIntervalWeeks"
     FROM app_setting s
     LEFT JOIN app_user u ON u.id = s.responsible_coordinator_user_id AND u.is_active`,
  );
  return rows[0];
}

export async function setCoordinator(client, userId) {
  await client.query('UPDATE app_setting SET responsible_coordinator_user_id = $1', [userId]);
}

export async function setAutomatic(client, automatic) {
  await client.query('UPDATE app_setting SET automatic = $1', [automatic]);
}

export async function setRoundInterval(client, weeks) {
  await client.query('UPDATE app_setting SET round_interval_weeks = $1', [weeks]);
}

export async function lastSync(client) {
  const { rows } = await client.query('SELECT systemone_synced_at AS "lastSyncAt", systemone_problem AS problem FROM app_setting');
  return rows[0];
}

export async function setSynced(client, problem) {
  await client.query('UPDATE app_setting SET systemone_synced_at = now(), systemone_problem = $1', [problem]);
}

export async function setSyncProblem(client, problem) {
  await client.query('UPDATE app_setting SET systemone_problem = $1', [problem]);
}

export async function adminEmails(client) {
  const { rows } = await client.query(
    `SELECT u.email FROM employee e JOIN app_user u ON u.id = e.user_id JOIN role r ON r.id = e.role_id
     WHERE r.key = 'admin' AND u.is_active`,
  );
  return rows.map((r) => r.email);
}

// Who answers for the coordinator's work: the coordinator, or without one every active administrator
export async function responsibleEmails(client) {
  const { rows } = await client.query(
    'SELECT u.email FROM app_setting s JOIN app_user u ON u.id = s.responsible_coordinator_user_id AND u.is_active',
  );
  return rows.length ? rows.map((r) => r.email) : adminEmails(client);
}
