// The week is the Monday in timeZone; the row exists from openHour that day. ON CONFLICT covers both
// this week's row and the one-open index, so an open task from an earlier week keeps its deadline (FR-031).
export async function insertForWeek(client, now, timeZone, openHour) {
  await client.query(
    `INSERT INTO monday_task (week_start)
     SELECT week_start FROM (
       SELECT date_trunc('week', $1::timestamptz AT TIME ZONE $2)::date AS week_start, $1::timestamptz AT TIME ZONE $2 AS local
     ) w
     WHERE local >= week_start + make_interval(hours => $3)
     ON CONFLICT DO NOTHING`,
    [now, timeZone, openHour],
  );
}

// uploaded: an import since the task's week began, which is the first step of the round
export async function findOpen(client, timeZone, deadlineDays, deadlineHour) {
  const { rows } = await client.query(
    `SELECT (week_start + $2::int + make_interval(hours => $3)) AT TIME ZONE $1 AS "dueAt",
            EXISTS (SELECT 1 FROM show_import WHERE imported_at >= week_start::timestamp AT TIME ZONE $1) AS uploaded
     FROM monday_task WHERE outcome IS NULL`,
    [timeZone, deadlineDays, deadlineHour],
  );
  return rows[0] ?? null;
}

// At most one task is open (unique index in 003_shows.sql), so this closes that one or none
export async function closeOpen(client, outcome, actorUserId) {
  const { rowCount } = await client.query(
    'UPDATE monday_task SET outcome = $1, closed_by = $2, closed_at = now() WHERE outcome IS NULL',
    [outcome, actorUserId],
  );
  return rowCount > 0;
}
