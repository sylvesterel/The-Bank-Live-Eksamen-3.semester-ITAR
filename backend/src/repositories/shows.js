import { FIELDS } from '../shows/fields.js';
import { SHOW_FREELANCERS } from './showFreelancers.js';
import { correctableAfterCheck } from './showChanges.js';
import { likePattern, page, TOTAL } from './paging.js';
import { coming } from './staffingRules.js';

// Aliased to the field keys of shows/fields.js, so a show and a parsed row compare key by key.
// Dates and amounts come back as text: no time zone shifts and no floats.
const SELECT_SHOW = `
  SELECT s.id, a.name AS "artistName", s.presence, st.systemone_name AS setup, s.setup_id AS "setupId", s.venue, s.city,
         s.start_date::text AS start_date, s.end_date::text AS end_date, s.time_text, s.set_length,
         s.setup_text, s.notes, s.stage, s.systemone_status, s.fee::text AS fee,
         s.breakeven::text AS breakeven, s.currency, s.visibility, s.send_excluded_at IS NOT NULL AS "sendExcluded",
         s.systemone_id AS "systemoneId"
  FROM show s
  JOIN setup st ON st.id = s.setup_id
  JOIN artist a ON a.id = st.artist_id`;

// Every coming show, not only the file's artists, since a show missing from the extract is a
// change too (FR-012). Past shows only for the file's artists on the file's dates (FR-007), and those the rows name by
// SystemOne's id, whatever their date.
export async function candidatesForArtists(client, artistNames, dates, today, systemoneIds) {
  const { rows } = await client.query(
    `${SELECT_SHOW}
     WHERE s.start_date >= $3 OR (a.name = ANY($1) AND s.start_date = ANY($2::date[])) OR s.systemone_id = ANY($4)
     ORDER BY s.id`,
    [artistNames, dates, today, systemoneIds],
  );
  return rows;
}

export async function findById(client, id) {
  const { rows } = await client.query(`${SELECT_SHOW} WHERE s.id = $1`, [id]);
  return rows[0] ?? null;
}

const params = (v) => [v.setupId, v.venue, v.city, v.start_date, v.end_date, v.time_text, v.set_length,
  v.setup_text, v.notes, v.stage, v.systemone_status, v.fee, v.breakeven, v.currency, v.visibility];

export async function insert(client, values) {
  const { rows } = await client.query(
    `INSERT INTO show (setup_id, venue, city, start_date, end_date, time_text, set_length, setup_text,
                       notes, stage, systemone_status, fee, breakeven, currency, visibility, systemone_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
     RETURNING id`,
    [...params(values), values.systemoneId ?? null],
  );
  return rows[0].id;
}

// Writes every field: the extract is the whole truth for the show (constitution I)
export async function updateFields(client, id, values) {
  await client.query(
    `UPDATE show SET setup_id = $1, venue = $2, city = $3, start_date = $4, end_date = $5, time_text = $6,
       set_length = $7, setup_text = $8, notes = $9, stage = $10, systemone_status = $11, fee = $12,
       breakeven = $13, currency = $14, visibility = $15
     WHERE id = $16`,
    [...params(values), id],
  );
}

// Not one of the fields: a file has no ids, so an import from one must not clear it
export async function setSystemoneId(client, id, systemoneId) {
  await client.query('UPDATE show SET systemone_id = $2 WHERE id = $1', [id, systemoneId]);
}

// The column comes from fields.js, never from input. For setup, value is the setup's id.
export async function setField(client, id, key, value) {
  await client.query(`UPDATE show SET ${FIELDS[key].column} = $2 WHERE id = $1`, [id, value]);
}

export async function setPresence(client, id, presence) {
  await client.query('UPDATE show SET presence = $2 WHERE id = $1', [id, presence]);
}

// The first who and when stand, so a show deselected again keeps its mark
export async function excludeFromRound(client, ids, actorUserId) {
  await client.query(
    'UPDATE show SET send_excluded_at = now(), send_excluded_by = $2 WHERE id = ANY($1) AND send_excluded_at IS NULL',
    [ids, actorUserId],
  );
}

export async function includeInRound(client, id) {
  const { rowCount } = await client.query(
    'UPDATE show SET send_excluded_at = NULL, send_excluded_by = NULL WHERE id = $1 AND send_excluded_at IS NOT NULL',
    [id],
  );
  return rowCount > 0;
}

export async function insertImport(client, importedBy) {
  const { rows } = await client.query('INSERT INTO show_import (imported_by) VALUES ($1) RETURNING id', [importedBy]);
  return rows[0].id;
}

// Steps are derived from the timestamps (data-model.md), never stored. Changes the agent has
// approved are history, except while the agent may still correct them (checked). c is the change, a the artist.
const OPEN_CHANGE = `(c.agent_approved_at IS NULL OR ${correctableAfterCheck('c', 'a.id')})`;

const PENDING_CHANGES = `
  COALESCE((
    SELECT json_agg(x ORDER BY x.id) FROM (
      SELECT c.id, c.kind, c.field_key AS field, c.old_value AS "oldValue", c.new_value AS "newValue",
             CASE WHEN c.agent_approved_at IS NOT NULL THEN 'checked'
                  WHEN c.coordinator_approved_at IS NULL THEN 'coordinator'
                  WHEN c.sent_to_agent_at IS NULL THEN 'ready'
                  ELSE 'sent' END AS step,
             c.agent_approved_at AS "agentApprovedAt",
             CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'name', u.name) END AS "agentApprovedBy"
      FROM show_change c LEFT JOIN app_user u ON u.id = c.agent_approved_by
      WHERE c.show_id = s.id AND ${OPEN_CHANGE}
    ) x
  ), '[]')`;

// extra is a fixed column list from this file, never input
const selectList = (extra = '') => `
  SELECT ${extra} s.id, a.id AS "artistId", a.name AS "artistName", st.name AS "setupName",
         st.systemone_name AS "systemoneName", s.start_date::text AS "startDate", s.end_date::text AS "endDate",
         s.time_text AS "timeText", s.venue, s.city, s.setup_text AS "setupText", s.set_length AS "setLength",
         s.systemone_status AS "systemoneStatus", s.fee::text AS fee, s.presence, s.notes, s.stage,
         s.freelancers_edited_at IS NOT NULL AS "freelancersEdited", s.send_excluded_at AS "sendExcludedAt",
         ${PENDING_CHANGES} AS changes
  FROM show s
  JOIN setup st ON st.id = s.setup_id
  JOIN artist a ON a.id = st.artist_id`;

// FR-009: free text on what names a show. p is the parameter number of likePattern(q), ar the artist's alias.
export const showSearch = (p, ar = 'a') => `(${p}::text IS NULL OR ${ar}.name ILIKE ${p} OR st.name ILIKE ${p}
  OR st.systemone_name ILIKE ${p} OR s.venue ILIKE ${p} OR s.city ILIKE ${p})`;

// FR-008: a period as dates, so "coming" is the same rule as staffing's. from and before are parameter numbers.
const startsIn = (from, before) => `(${from}::date IS NULL OR ${coming(from)}) AND (${before}::date IS NULL OR NOT ${coming(before)})`;

// Past shows run newest first (FR-008)
const order = (newestFirst) => (newestFirst ? 'ORDER BY s.start_date DESC, s.time_text DESC, s.id DESC' : 'ORDER BY s.start_date, s.time_text, s.id');

// pending: only shows with an open change, which is all the coordinator's review and the agent's check-up read
export async function list(client, { artistId = null, freelancersEdited = false, pending = false, from = null, before = null, to = null, q = null, newestFirst = false, limit, offset }) {
  const { rows } = await client.query(
    `${selectList(`${TOTAL},`)}
     WHERE ($1::bigint IS NULL OR a.id = $1) AND (NOT $2 OR s.freelancers_edited_at IS NOT NULL)
       AND ${startsIn('$3', '$4')} AND ($9::date IS NULL OR s.start_date <= $9) AND ${showSearch('$5')}
       AND (NOT $8 OR EXISTS (SELECT 1 FROM show_change c WHERE c.show_id = s.id AND ${OPEN_CHANGE}))
     ${order(newestFirst)} LIMIT $6 OFFSET $7`,
    [artistId, freelancersEdited, from, before, likePattern(q), limit, offset, pending, to],
  );
  return page(rows);
}

// The shows the freelancer is on, and every show they answered, so a decline stays after the production
// manager replaces them (003 FR-014). The answer is the last one given; the request and hand-over let the
// service derive whether it still counts.
export async function listForFreelancer(client, freelancerId, { from = null, before = null, newestFirst = false, limit, offset }) {
  const { rows } = await client.query(
    `SELECT l.*, ${TOTAL}, s.production_at AS "productionAt", m.requested_at AS "requestedAt", m.show_id IS NOT NULL AS "onShow", (
       SELECT json_build_object('answer', a.answer, 'reason', a.reason, 'answeredAt', a.answered_at,
                                'answeredBy', (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u WHERE u.id = a.answered_by))
       FROM show_answer a WHERE a.show_id = l.id AND a.freelancer_user_id = $1
     ) AS answer
     FROM (${selectList()}
           WHERE s.id IN (SELECT show_id FROM show_freelancer WHERE freelancer_user_id = $1
                          UNION SELECT show_id FROM show_answer WHERE freelancer_user_id = $1)) l
     JOIN show s ON s.id = l.id
     LEFT JOIN show_freelancer m ON m.show_id = l.id AND m.freelancer_user_id = $1
     WHERE ${startsIn('$2', '$3')}
     ${order(newestFirst)} LIMIT $4 OFFSET $5`,
    [freelancerId, from, before, limit, offset],
  );
  return page(rows);
}

// A deactivated agent counts as no agent (FR-023)
export async function detail(client, id) {
  const { rows } = await client.query(
    `SELECT l.*, s.breakeven::text AS breakeven, s.currency, s.visibility,
            (SELECT json_build_object('id', u.id, 'name', u.name)
             FROM app_user u WHERE u.id = a.agent_user_id AND u.is_active) AS agent,
            (SELECT json_build_object('id', u.id, 'name', u.name) FROM app_user u WHERE u.id = s.send_excluded_by) AS "sendExcludedBy",
            ${SHOW_FREELANCERS}
     FROM (${selectList()} WHERE s.id = $1) l
     JOIN show s ON s.id = l.id
     JOIN artist a ON a.id = l."artistId"`,
    [id],
  );
  return rows[0] ?? null;
}
