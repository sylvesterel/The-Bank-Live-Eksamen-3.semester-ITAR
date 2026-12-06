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
