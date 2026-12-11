// The staffing rules as SQL, defined once for every query (constitution II); staffing/memberState.js holds
// the same rules for one freelancer in JS, and the two change together. Built from fixed aliases, never from
// input: s is the show, m its show_freelancer and a the freelancer's show_answer.

// FR-003, US1 scenario 4: a coming show starts today or later. today is the caller's parameter number.
export const coming = (today) => `s.start_date >= ${today}`;

// Asked since the show's latest hand-over; an older question is unsent, since the show may have changed (FR-012)
export const ASKED = 'm.requested_at >= s.production_at';
export const UNSENT = `(m.requested_at IS NULL OR NOT ${ASKED})`;

// The answer counts only for the latest request (FR-012)
export const ANSWERED = 'a.answered_at >= m.requested_at';

export const DECLINED = `${ASKED} AND ${ANSWERED} AND a.answer = 'declined'`;

// 006 FR-008: for the freelancer m on show s (st its setup, u the freelancer), the other artists with a show not
// cancelled on overlapping dates that the freelancer is on too. A decline that counts, to either show, frees the
// day. The inner query names its own s, st, m and a, so the rules above read the other show.
export const ALSO_ON = `CASE WHEN COALESCE(${DECLINED}, false) THEN '[]'::json ELSE (
  SELECT COALESCE(json_agg(DISTINCT o.artist ORDER BY o.artist), '[]') FROM (
    SELECT ar.name AS artist, ar.id AS artist_id, s.start_date, s.end_date
    FROM show_freelancer m JOIN show s ON s.id = m.show_id JOIN setup st ON st.id = s.setup_id JOIN artist ar ON ar.id = st.artist_id
    LEFT JOIN show_answer a ON a.show_id = m.show_id AND a.freelancer_user_id = m.freelancer_user_id
    WHERE m.freelancer_user_id = u.id AND s.presence <> 'cancelled' AND NOT COALESCE(${DECLINED}, false)
  ) o
  WHERE o.artist_id <> st.artist_id AND o.start_date <= s.end_date AND o.end_date >= s.start_date) END`;

// The show fields the freelancer sees (never the fee), keyed as shows/fields.js
const TOLD = `jsonb_build_object('start_date', s.start_date, 'end_date', s.end_date, 'time_text', s.time_text,
  'venue', s.venue, 'city', s.city, 'set_length', s.set_length, 'stage', s.stage, 'notes', s.notes)`;

// A request's SET: asked again, changes holds the fields that differ from what the freelancer was shown last;
// asked for the first time, it is NULL. SET reads the row's old told and requested_at.
export const ASK = `requested_at = clock_timestamp(), told = ${TOLD},
  changes = CASE WHEN m.requested_at IS NULL THEN NULL ELSE (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('field', n.key, 'from', o.value, 'to', n.value)), '[]')
    FROM jsonb_each(${TOLD}) n JOIN jsonb_each(m.told) o ON o.key = n.key
    WHERE o.value IS DISTINCT FROM n.value) END`;
