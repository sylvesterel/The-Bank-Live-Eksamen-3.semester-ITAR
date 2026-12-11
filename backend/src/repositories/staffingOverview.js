import { likePattern, page, TOTAL } from './paging.js';
import { showSearch } from './shows.js';
import { PRODUCTION, selectStaffing, STATE, toStaff } from './staffing.js';
import { ANSWERED, ASKED, coming, DECLINED, UNSENT } from './staffingRules.js';

// Staffing across artists (004). Fragments are built from fixed aliases, never from input: s is the show, st its setup,
// ar its artist, m a show_freelancer and a that freelancer's show_answer.

// The menu's counts per artist need only each show's state and its active freelancers' request and answer, not
// everything the artist's page shows (FR-008)
export async function counts(client, today) {
  const { rows } = await client.query(
    `SELECT ar.id AS "artistId", ar.name AS "artistName", ${PRODUCTION} AS production, s.start_date::text AS "startDate",
            s.production_at AS "productionAt", ${STATE} AS state,
            COALESCE((
              SELECT json_agg(json_build_object('requestedAt', m.requested_at, 'answer', a.answer, 'answeredAt', a.answered_at))
              FROM show_freelancer m
              JOIN app_user u ON u.id = m.freelancer_user_id
              LEFT JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
              WHERE m.show_id = s.id AND u.is_active
            ), '[]') AS members
     FROM show s JOIN setup st ON st.id = s.setup_id JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN app_user p ON p.id = ar.production_user_id AND p.is_active
     WHERE ${toStaff('$1')} ORDER BY ar.name, ar.id, s.start_date, s.id`,
    [today],
  );
  return rows;
}

// FR-006: an active freelancer on the show in the state, by staffingRules.js. missing is asked without a valid answer,
// both awaiting and assumed, since the deadline is only derived in memberState (research §4).
const ANSWERS = {
  declined: DECLINED,
  accepted: `${ASKED} AND ${ANSWERED} AND a.answer = 'accepted'`,
  missing: `${ASKED} AND NOT COALESCE(${ANSWERED}, false)`,
  unsent: UNSENT,
};
const withAnswer = (state) => `EXISTS (SELECT 1 FROM show_freelancer m
  JOIN app_user u ON u.id = m.freelancer_user_id
  LEFT JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
  WHERE m.show_id = s.id AND u.is_active AND ${ANSWERS[state]})`;

// 006 FR-008: q also finds an active freelancer on the show, so one freelancer's shows show across artists
const freelancerSearch = (p) => `EXISTS (SELECT 1 FROM show_freelancer m JOIN app_user u ON u.id = m.freelancer_user_id
  WHERE m.show_id = s.id AND u.is_active AND u.name ILIKE ${p})`;

// FR-006: every show not cancelled from the date on, also before production. The page is chosen on ids first, so only
// its shows get their freelancers. answers is one of the keys above (the validator's enum), never SQL.
export async function shows(client, { from, to = null, artistId = null, productionUserId = null, answers = null, q = null, limit, offset }) {
  const { rows } = await client.query(
    `WITH shown AS (
       SELECT s.id, ${TOTAL}
       FROM show s JOIN setup st ON st.id = s.setup_id JOIN artist ar ON ar.id = st.artist_id
       WHERE s.presence <> 'cancelled' AND ${coming('$1')} AND ($2::date IS NULL OR s.start_date <= $2)
         AND ($3::bigint IS NULL OR ar.id = $3) AND ($4::bigint IS NULL OR ar.production_user_id = $4)
         AND (${showSearch('$5', 'ar')} OR ${freelancerSearch('$5')}) AND ${answers ? withAnswer(answers) : 'true'}
       ORDER BY s.start_date, s.time_text, s.id LIMIT $6 OFFSET $7
     )
     ${selectStaffing(`shown."_total", ar.id AS "artistId", ar.name AS "artistName", ${PRODUCTION} AS production,`)}
     JOIN shown ON shown.id = s.id
     JOIN artist ar ON ar.id = st.artist_id
     LEFT JOIN app_user p ON p.id = ar.production_user_id AND p.is_active
     ORDER BY s.start_date, s.time_text, s.id`,
    [from, to, artistId, productionUserId, likePattern(q), limit, offset],
  );
  return page(rows);
}
