import { ANSWER_WORKDAYS, dueAfter } from '../config/tasks.js';

// Derived from timestamps, never stored (research §2). A request older than the show's latest hand-over to
// production is unsent, since the show may have changed; an answer counts only for the latest request
// (FR-012); no answer after the deadline counts as available (constitution I). Without productionAt
// (the freelancer's own view) the last request stands. repositories/staffingRules.js holds the same rules as
// SQL; the two change together.
export function memberState({ requestedAt, productionAt = null, answer = null, answeredAt = null }, now) {
  if (!requestedAt || (productionAt && requestedAt < productionAt)) return { state: 'unsent', dueAt: null };
  const dueAt = dueAfter(requestedAt, ANSWER_WORKDAYS);
  if (answer && answeredAt >= requestedAt) return { state: answer, dueAt };
  return { state: now > dueAt ? 'assumed' : 'awaiting', dueAt };
}
