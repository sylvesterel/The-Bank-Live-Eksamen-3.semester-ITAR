import { getConfig } from '../config/env.js';
import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { agentCorrectionsMail } from '../mail/agentCorrectionsMail.js';
import { sendMail } from '../mail/sendMail.js';
import * as corrections from '../repositories/corrections.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import * as showChanges from '../repositories/showChanges.js';
import * as shows from '../repositories/shows.js';
import { FIELDS } from './fields.js';

const display = (field, value) => (value === null ? null : FIELDS[field].display(value));

// FR-026: once the approval leaves the artist checked in a round, the agent's corrections there go
// to the coordinator, each once (analyse M2). Returns the mail to send after commit, or null.
async function correctionsNotice(client, artistId, approved) {
  const found = [];
  for (const roundId of new Set(approved.map((c) => c.roundId).filter(Boolean))) {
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
  return {
    to: await settings.responsibleEmails(client),
    ...agentCorrectionsMail(found[0].artistName, lines, `${getConfig().frontendOrigin}/runde`),
  };
}

// Logged only when something was approved, so a repeated click leaves no trace (FR-016, FR-037).
// Under the import lock: the agent stage ends changes and can cancel shows, which an import plans
// on, and the coordinator stage must see the artist's corrections as they are.
export async function approve(actorUserId, { stage, showIds, artistId }) {
  const { approved, notice } = await withTransaction(async (client) => {
    await imports.lock(client);
    // FR-015, BPMN: "Ret SystemOne og Back Office" comes before "Godkend shows"
    if (stage === 'coordinator' && (await corrections.openCoordinatorArtistIds(client)).includes(artistId)) {
      throw new HttpError(409, 'conflict', 'Artisten har åbne rettelser. Ret dem i SystemOne, før artisten godkendes.');
    }
    const rows = await showChanges.approve(client, { stage, showIds, artistId, actorUserId });
    if (rows.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    if (stage !== 'agent') return { approved: rows.length, notice: null };
    // FR-027: an absence the agent approves cancels the show, so it is never "Godkendt"
    for (const c of rows) if (c.kind === 'missing') await shows.setPresence(client, c.showId, 'cancelled');
    return { approved: rows.length, notice: await correctionsNotice(client, artistId, rows) };
  });
  // After commit, so a failed mail never rolls back the agent's approval; the round shows them anyway
  if (notice?.to.length) {
    await sendMail(notice).catch((err) => console.error(`Mail om agentrettelser for artist ${artistId} fejlede`, err));
  }
  return { approved };
}
