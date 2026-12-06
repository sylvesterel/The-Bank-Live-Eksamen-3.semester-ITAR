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
import { memberState } from './memberState.js';

// FR-009: the freelancer's own view keeps the last request, so a show handed to production again stays
// visible with the answer given, until the production manager asks again
export async function myShows(freelancerId, now = new Date(), client = getPool()) {
  return (await answers.myShows(client, freelancerId, localToday(now))).map(({ requestedAt, answer, reason, answeredAt, ...show }) => {
    const { state, dueAt } = memberState({ requestedAt, answer, answeredAt }, now);
    const answered = state === 'accepted' || state === 'declined';
    return {
      ...show,
      state,
      reason: state === 'declined' ? reason : null,
      answeredAt: answered ? answeredAt.toISOString() : null,
      dueAt: dueAt.toISOString(),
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

// FR-010: the whole answer or nothing, so a stale list never saves only part of what was chosen
export async function answer(freelancerId, { showIds, answer: given, reason }) {
  const text = given === 'declined' ? reason?.trim() : null;
  if (given === 'declined' && !text) throw new HttpError(400, 'bad_request', 'Skriv, hvorfor du ikke kan');
  const ids = [...new Set(showIds)];
  const notices = await withTransaction(async (client) => {
    if ((await answers.answerable(client, freelancerId, ids)).length < ids.length) {
      throw new HttpError(404, 'not_found', 'Et eller flere af showene findes ikke blandt dine shows');
    }
    await answers.saveAnswers(client, freelancerId, ids, given, text);
    await securityEvents.record(client, 'show_answered', { actorUserId: freelancerId });
    return text ? declineNotices(client, ids, text, await users.findMe(client, freelancerId)) : [];
  });
  // After commit, so a failed mail never loses the answer; the decline stands in Opgaver anyway
  await Promise.all(
    notices.filter((n) => n.to.length).map(({ artistId, ...mail }) =>
      sendMail(mail).catch((err) => console.error(`Afvisningsmail for artist ${artistId} fejlede`, err)),
    ),
  );
  return { answered: ids.length };
}
