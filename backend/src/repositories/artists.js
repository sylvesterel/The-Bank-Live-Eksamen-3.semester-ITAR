import { likePattern } from './paging.js';
import { SELECT_MEMBER } from './setups.js';

// DO UPDATE instead of DO NOTHING, so RETURNING also yields the id of an existing artist
export async function findOrCreateByName(client, name) {
  const { rows } = await client.query(
    `INSERT INTO artist (name) VALUES ($1)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [name],
  );
  return rows[0].id;
}

export async function findByNames(client, names) {
  const { rows } = await client.query('SELECT id, name FROM artist WHERE name = ANY($1)', [names]);
  return rows;
}

// Case-insensitive, so the import can refuse a name that differs only in case (FR-004)
export async function findByNamesInsensitive(client, names) {
  const { rows } = await client.query(
    'SELECT id, name FROM artist WHERE lower(name) = ANY(SELECT lower(n) FROM unnest($1::text[]) n)',
    [names],
  );
  return rows;
}

// FR-013: few enough to come whole; q narrows by name
export async function list(client, q = null) {
  const { rows } = await client.query(
    `SELECT a.id, a.name, COALESCE((
       SELECT json_agg(x ORDER BY x.name, x.id) FROM (
         SELECT s.id, s.name, s.systemone_name AS "systemoneName",
                (SELECT count(*) FROM setup_member m WHERE m.setup_id = s.id)::int AS "memberCount"
         FROM setup s WHERE s.artist_id = a.id
       ) x
     ), '[]') AS setups
     FROM artist a
     WHERE $1::text IS NULL OR a.name ILIKE $1
     ORDER BY a.name, a.id`,
    [likePattern(q)],
  );
  return rows;
}

export async function findDetail(client, id) {
  const { rows } = await client.query(
    `SELECT a.id, a.name, COALESCE((
       SELECT json_agg(x ORDER BY x.name, x.id) FROM (
         SELECT s.id, s.name, s.systemone_name AS "systemoneName", COALESCE((
           SELECT json_agg(mm ORDER BY mm.name, mm."freelancerId")
           FROM (${SELECT_MEMBER} WHERE m.setup_id = s.id) mm
         ), '[]') AS members
         FROM setup s WHERE s.artist_id = a.id
       ) x
     ), '[]') AS setups,
     (SELECT json_build_object('id', u.id, 'name', u.name, 'active', u.is_active)
      FROM app_user u WHERE u.id = a.agent_user_id) AS agent,
     (SELECT json_build_object('id', u.id, 'name', u.name, 'active', u.is_active)
      FROM app_user u WHERE u.id = a.production_user_id) AS production
     FROM artist a
     WHERE a.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function setAgent(client, id, userId) {
  const { rowCount } = await client.query('UPDATE artist SET agent_user_id = $2 WHERE id = $1', [id, userId]);
  return rowCount === 1;
}

export async function setProduction(client, id, userId) {
  const { rowCount } = await client.query('UPDATE artist SET production_user_id = $2 WHERE id = $1', [id, userId]);
  return rowCount === 1;
}

// Only an active agent gets the check-up (FR-023, FR-025): without one, nobody is mailed, and the
// coordinator's task is to choose an agent, who is then mailed (agent.service)
export async function checkupRecipients(client, ids) {
  const { rows } = await client.query(
    `SELECT a.id AS "artistId", a.name AS "artistName", ag.id AS "assigneeUserId", ag.email,
            ag.id IS NULL AS "missingAgent"
     FROM artist a
     LEFT JOIN app_user ag ON ag.id = a.agent_user_id AND ag.is_active
     WHERE a.id = ANY($1)
     ORDER BY a.name, a.id`,
    [ids],
  );
  return rows;
}
