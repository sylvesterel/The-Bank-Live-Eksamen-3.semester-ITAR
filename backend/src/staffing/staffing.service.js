import { ANSWER_WORKDAYS, dueAfter, dueText, localToday } from '../config/tasks.js';
import { getConfig } from '../config/env.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { sendMail } from '../mail/sendMail.js';
import { staffingRequestMail } from '../mail/staffingRequestMail.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as staffing from '../repositories/staffing.js';
import { changeLines } from '../shows/fields.js';
import { create as createAnswerLink } from './answerLinks.service.js';
import { memberState } from './memberState.js';

const date = (value) => (value ? new Date(value) : null);
const iso = (value) => value?.toISOString() ?? null;

// The reason and time belong to the answer that counts, never to an older one (FR-012)
export function member(m, productionAt, now) {
  const requestedAt = date(m.requestedAt);
  const answeredAt = date(m.answeredAt);
  const { state, dueAt } = memberState({ requestedAt, productionAt, answer: m.answer, answeredAt }, now);
  const answered = state === 'accepted' || state === 'declined';
  return {
    freelancerId: m.freelancerId,
    name: m.name,
    email: m.email,
    phone: m.phone,
    relation: m.relation,
    isActive: m.isActive,
    state,
    requestedAt: iso(requestedAt),
    dueAt: iso(dueAt),
    reason: state === 'declined' ? m.reason : null,
    answeredAt: answered ? iso(answeredAt) : null,
    // Set when an employee registered the answer for the freelancer (FR-027)
    answeredBy: answered ? m.answeredBy : null,
    // Only where the staffing is read, not on the freelancer's own page
    alsoOn: m.alsoOn,
  };
}

export const toShow = ({ productionAt, members, ...show }, now) => ({
  ...show,
  productionAt: iso(productionAt),
  members: members.map((m) => member(m, productionAt, now)),
});

// FR-004, FR-014, FR-019
export async function get(artistId, now = new Date(), client = getPool()) {
  const artist = await staffing.artist(client, artistId);
  if (!artist) throw new HttpError(404, 'not_found', 'Artisten findes ikke');
  const shows = (await staffing.shows(client, artistId, localToday(now))).map((show) => toShow(show, now));
  return { artist, shows, declines: await staffing.unseenDeclines(client, artistId) };
}

// FR-026: who said yes and no and what was sent, on the show page. Before production there is no staffing state.
export async function forShow(showId, now = new Date(), client = getPool()) {
  const row = await staffing.show(client, showId);
  if (!row) return null;
  const show = toShow(row, now);
  return {
    state: show.productionAt ? show.state : null,
    productionAt: show.productionAt,
    approvedAt: show.approvedAt,
    approvedBy: show.approvedBy,
    members: show.members,
    formerDeclines: show.formerDeclines,
    removals: show.removals,
  };
}

// FR-005: all or nothing, so a stale page never approves only part of what it showed. shown is each show with
// the hand-over (productionAt) the page showed.
export function approve(artistId, shown, actorUserId, now = new Date()) {
  return withTransaction(async (client) => {
    const ids = [...new Set(shown.map((s) => s.id))];
    if ((await staffing.staffable(client, artistId, shown, localToday(now))).length < ids.length) {
      throw new HttpError(409, 'conflict', 'Et eller flere af showene skal ikke bemandes længere eller er ændret siden. Hent siden igen.');
    }
    const approved = await staffing.approve(client, ids, actorUserId);
    await securityEvents.record(client, 'staffing_approved', { actorUserId });
    return { approved };
  });
}

const myShowsLink = (artistId) => `${getConfig().frontendOrigin}/mine-shows?artist=${artistId}`;
const answerLink = (token) => `${getConfig().frontendOrigin}/svar/${token}`;

// FR-007, FR-008, FR-020: the requests and removals are stored first; the mails go after commit, one per
// freelancer, and a failed one is logged, since the freelancer sees the shows at login anyway. Each mail with
// shows to answer gets a new link, made in the same transaction, that replaces the freelancer's older ones (FR-028).
export async function send(artistId, message, actorUserId, now = new Date()) {
  const { requested, removed, tokens } = await withTransaction(async (client) => {
    const today = localToday(now);
    const asked = await staffing.lockToAsk(client, artistId, today);
    const result = { requested: await staffing.request(client, artistId, today, asked), removed: await staffing.notifyRemovals(client, artistId, today) };
    if (!result.requested.length && !result.removed.length) {
      throw new HttpError(409, 'conflict', 'Der er intet at sende. Godkend et show med freelancere først.');
    }
    await securityEvents.record(client, 'freelancers_requested', { actorUserId });
    result.tokens = new Map();
    for (const freelancerId of new Set(result.requested.map((r) => r.freelancerId))) {
      result.tokens.set(freelancerId, await createAnswerLink(client, freelancerId, now));
    }
    return result;
  });
  const perFreelancer = Map.groupBy([...requested, ...removed], (r) => r.freelancerId);
  const due = dueText(dueAfter(now, ANSWER_WORKDAYS));
  const text = message?.trim();
  await Promise.all(
    [...perFreelancer.values()].map((rows) => {
      const [{ freelancerId, email, name, artistName }] = rows;
      const token = tokens.get(freelancerId);
      const asked = rows
        .filter((r) => requested.includes(r))
        .map((r) => ({ ...r, changes: changeLines(r.changes) }))
        .sort((x, y) => x.startDate.localeCompare(y.startDate) || (x.timeText ?? '').localeCompare(y.timeText ?? ''));
      const mail = staffingRequestMail({
        name,
        artistName,
        message: text,
        shows: asked,
        removed: rows.filter((r) => removed.includes(r)),
        due,
        link: token ? answerLink(token) : null,
        overview: myShowsLink(artistId),
      });
      return sendMail({ to: email, ...mail }).catch((err) => console.error(`Bemandingsmail for artist ${artistId} fejlede`, err));
    }),
  );
  return { freelancers: perFreelancer.size, shows: new Set(requested.map((r) => r.showId)).size, removed: removed.length };
}

export function markSeen(artistId, declines, actorUserId) {
  return withTransaction(async (client) => {
    const seen = await staffing.markSeen(client, artistId, declines, actorUserId);
    if (seen) await securityEvents.record(client, 'declines_seen', { actorUserId });
    return { seen };
  });
}
