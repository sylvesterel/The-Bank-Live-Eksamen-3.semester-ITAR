import { createHash, randomBytes } from 'node:crypto';
import { ANSWER_LINK_DAYS } from '../config/auth.js';
import { localToday } from '../config/tasks.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as answerLinks from '../repositories/answerLinks.js';
import * as answers from '../repositories/answers.js';
import * as freelancers from '../repositories/freelancers.js';
import { myShows, register, sendNotices, toGroup } from './answers.service.js';

// 003 FR-028: the mail's link answers without a login. 32 random bytes, and only the hash is stored, as for
// sessions; it reaches one freelancer's own shows and ends at the answer (constitution III).

const hash = (token) => createHash('sha256').update(token).digest();
const DAY_MS = 86_400_000;

// A new mail with shows replaces the freelancer's older links, and the new one gathers every show they still
// have to answer, across artists, so one link always answers everything. The caller holds the freelancer's lock,
// so two sends to the same freelancer never leave two links.
export async function create(client, freelancerId, now) {
  await answerLinks.replaceFor(client, freelancerId);
  const showIds = await answers.pendingShowIds(client, freelancerId, localToday(now));
  const token = randomBytes(32).toString('base64url');
  await answerLinks.insert(client, { tokenHash: hash(token), freelancerId, showIds, expiresAt: new Date(now.getTime() + ANSWER_LINK_DAYS * DAY_MS) });
  return token;
}

async function usable(client, token, now, lock = false) {
  let link = await answerLinks.find(client, hash(token));
  // Every write of the freelancer's answers and links takes this lock first, so read again under it: an answer
  // or a new mail may have ended the link meanwhile
  if (lock && link) {
    await freelancers.lock(client, link.freelancerId);
    link = await answerLinks.find(client, hash(token));
  }
  if (!link?.isActive) throw new HttpError(404, 'not_found', 'Linket findes ikke');
  if (link.replacedAt) throw new HttpError(410, 'gone', 'Du har fået en nyere mail. Brug linket i den; det samler alle dine shows.');
  if (link.usedAt || now >= link.expiresAt) {
    throw new HttpError(410, 'gone', 'Linket er brugt eller udløbet. Log ind med din mail for at se og svare på dine shows.');
  }
  return link;
}

// The mail's shows that are still the freelancer's, as on their own page; never fee or breakeven (FR-009)
export async function get(token, now = new Date(), client = getPool()) {
  const link = await usable(client, token, now);
  const ids = new Set(await answerLinks.showIds(client, link.id));
  const shows = (await myShows(link.freelancerId, now, client)).filter((s) => ids.has(s.id));
  return { name: link.name, expiresAt: link.expiresAt.toISOString(), shows };
}

// One answer for the whole link; registering it ends the link ("når svar er registreret", answerLinks.endFor)
export async function answer(token, { accepted = [], declined = [], reason }, now = new Date()) {
  const chosen = [...accepted, ...declined];
  if (!chosen.length || new Set(chosen).size < chosen.length) {
    throw new HttpError(400, 'bad_request', 'Vælg "Kan" eller "Kan ikke" én gang for hvert show');
  }
  const groups = [accepted.length && toGroup('accepted', accepted), declined.length && toGroup('declined', declined, reason)].filter(Boolean);
  const notices = await withTransaction(async (client) => {
    const link = await usable(client, token, now, true);
    const ids = new Set(await answerLinks.showIds(client, link.id));
    if (chosen.some((id) => !ids.has(id))) throw new HttpError(404, 'not_found', 'Et eller flere af showene hører ikke til linket');
    return register(client, link.freelancerId, groups);
  });
  await sendNotices(notices);
  return { answered: chosen.length };
}
