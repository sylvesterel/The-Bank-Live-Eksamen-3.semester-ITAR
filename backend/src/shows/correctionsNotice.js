import { getConfig } from '../config/env.js';
import { agentCorrectionsMail } from '../mail/agentCorrectionsMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as corrections from '../repositories/corrections.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';
import { displayValue as display, FIELDS } from './fields.js';

// FR-026: once the artist is checked in a round, the agent's corrections there go to the
// coordinator, each once (analyse M2): at the agent's approval, and at once for a correction made
// after it. Automatic, they are the administrators' to approve. Returns the mail to send after commit, or null.
export async function correctionsNotice(client, artistId, roundIds) {
  const found = [];
  for (const roundId of new Set(roundIds.filter(Boolean))) {
    if (await showChanges.checkedInRound(client, artistId, roundId)) {
      found.push(...(await corrections.markNotified(client, artistId, roundId)));
    }
  }
  if (!found.length) return null;
  const lines = found.map((c) => ({
    date: FIELDS.start_date.display(c.startDate),
    venue: c.venue,
    label: FIELDS[c.field].label,
    systemoneValue: display(c.field, c.systemoneValue),
    correctedValue: display(c.field, c.correctedValue),
  }));
  const { automatic } = await settings.get(client);
  return {
    to: automatic ? await settings.adminEmails(client) : await settings.responsibleEmails(client),
    ...agentCorrectionsMail(found[0].artistName, lines, `${getConfig().frontendOrigin}${automatic ? '/opgaver/ret' : '/runde'}`, automatic),
  };
}

// After commit, so a failed mail never rolls back the agent's work; the round shows the corrections anyway
export async function sendNotice(notice, artistId) {
  if (!notice?.to.length) return;
  await sendMail(notice).catch((err) => console.error(`Mail om agentrettelser for artist ${artistId} fejlede`, err));
}
