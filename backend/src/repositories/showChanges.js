// Only changes the agent has not approved; approved ones are history and never touched again
const CONFLICT = 'ON CONFLICT (show_id, kind, field_key) WHERE agent_approved_at IS NULL';
// FR-014: a change that moves again goes back to the coordinator, even if it was sent to the agent
const RESET = 'coordinator_approved_at = NULL, coordinator_approved_by = NULL, sent_to_agent_at = NULL';

export async function pendingFor(client, showIds) {
  const { rows } = await client.query(
    `SELECT show_id AS "showId", kind, field_key AS field, old_value AS "oldValue"
     FROM show_change WHERE show_id = ANY($1) AND agent_approved_at IS NULL`,
    [showIds],
  );
  return rows;
}

// old_value is kept on conflict, so it stays the last approved value
export async function upsertChanged(client, { showId, importId, field, oldValue, newValue }) {
  await client.query(
    `INSERT INTO show_change (show_id, import_id, kind, field_key, old_value, new_value)
     VALUES ($1, $2, 'changed', $3, $4, $5)
     ${CONFLICT} DO UPDATE SET import_id = EXCLUDED.import_id, new_value = EXCLUDED.new_value, ${RESET}`,
    [showId, importId, field, oldValue, newValue],
  );
}

// new, missing and returned; an existing one is reset, since the show it covers has changed
export async function upsertKind(client, { showId, importId, kind }) {
  await client.query(
    `INSERT INTO show_change (show_id, import_id, kind) VALUES ($1, $2, $3)
     ${CONFLICT} DO UPDATE SET import_id = EXCLUDED.import_id, ${RESET}`,
    [showId, importId, kind],
  );
}

export async function deletePending(client, showId, kind, field = null) {
  await client.query(
    `DELETE FROM show_change
     WHERE show_id = $1 AND kind = $2 AND field_key IS NOT DISTINCT FROM $3 AND agent_approved_at IS NULL`,
    [showId, kind, field],
  );
}
