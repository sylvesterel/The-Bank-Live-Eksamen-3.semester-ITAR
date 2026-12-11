import { localToday } from '../config/tasks.js';
import { getConfig } from '../config/env.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { declinesMail } from '../mail/declinesMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as answers from '../repositories/answers.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as users from '../repositories/users.js';
import { toldTags } from '../shows/changeTags.js';
import { changeLines } from '../shows/fields.js';
import { memberState } from './memberState.js';

// FR-009: the freelancer's own view keeps the last request, so a show handed to production again stays
// visible with the answer given, until the production manager asks again
export async function myShows(freelancerId, now = new Date(), client = getPool()) {
  return (await answers.myShows(client, freelancerId, localToday(now))).map(({ requestedAt, answer, reason, answeredAt, changes, ...show }) => {
    const { state, dueAt } = memberState({ requestedAt, answer, answeredAt }, now);
    const answered = state === 'accepted' || state === 'declined';
    return {
      ...show,
      state,
      reason: state === 'declined' ? reason : null,
      answeredAt: answered ? answeredAt.toISOString() : null,
      dueAt: dueAt.toISOString(),
      changes: changeLines(changes),
      tags: toldTags(changes),
    };
  });
}

const staffingLink = (artistId) => `${getConfig().frontendOrigin}/bemanding/${artistId}`;

// FR-013: one mail per artist, to its production manager or else whoever answers for the coordinator's work
async function declineNotices(client, showIds, reason, freelancer) {
  const perArtist = Map.groupBy(await answers.declineDetails(client, showIds), (d) => d.artistId);
  const notices = [];
  for (const [artistId, shows] of perArtist) {
    const [{ artistName, productionEmail }] = shows;
    notices.push({
      artistId,
      to: productionEmail ? [productionEmail] : await settings.responsibleEmails(client),
      cc: freelancer.email,
      replyTo: freelancer.email,
      ...declinesMail({ freelancerName: freelancer.name, artistName, reason, shows, link: staffingLink(artistId) }),
    });
  }
  return notices;
}

// One answer for some shows; a decline needs a reason (FR-010)
export function toGroup(answer, showIds, reason) {
  const text = answer === 'declined' ? reason?.trim() : null;
  if (answer === 'declined' && !text) throw new HttpError(400, 'bad_request', 'Skriv, hvorfor du ikke kan');
  return { showIds, answer, reason: text };
}

// FR-010: the whole answer or nothing, so a stale list never saves only part of what was chosen. Shared by the
// freelancer's own page and the mail's link (FR-028). Returns the decline mails to send after commit.
export async function register(client, freelancerId, groups) {
  const ids = [...new Set(groups.flatMap((g) => g.showIds))];
  if ((await answers.answerable(client, freelancerId, ids)).length < ids.length) {
    throw new HttpError(404, 'not_found', 'Et eller flere af showene findes ikke blandt dine shows');
  }
  let declined = [];
  for (const g of groups) {
    const saved = await answers.saveAnswers(client, freelancerId, g.showIds, g.answer, g.reason);
    if (g.answer === 'declined') declined = saved;
  }
  await securityEvents.record(client, 'show_answered', { actorUserId: freelancerId });
  // Only a new decline is mailed; one already given stands in Opgaver as it was
  if (!declined.length) return [];
  const { reason } = groups.find((g) => g.answer === 'declined');
  return declineNotices(client, declined, reason, await users.findMe(client, freelancerId));
}

// After commit, so a failed mail never loses the answer; the decline stands in Opgaver anyway
export function sendNotices(notices) {
  return Promise.all(
    notices.filter((n) => n.to.length).map(({ artistId, ...mail }) =>
      sendMail(mail).catch((err) => console.error(`Afvisningsmail for artist ${artistId} fejlede`, err)),
    ),
  );
}

export async function answer(freelancerId, { showIds, answer: given, reason }) {
  const group = toGroup(given, [...new Set(showIds)], reason);
  await sendNotices(await withTransaction((client) => register(client, freelancerId, [group])));
  return { answered: group.showIds.length };
}
