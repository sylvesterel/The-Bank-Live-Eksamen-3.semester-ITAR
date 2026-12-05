import { withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as corrections from '../repositories/corrections.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import * as shows from '../repositories/shows.js';

// Logged only when something was approved, so a repeated click leaves no trace (FR-016, FR-037).
// Under the import lock: the agent stage ends changes and can cancel shows, which an import plans
// on, and the coordinator stage must see the artist's corrections as they are.
export function approve(actorUserId, { stage, showIds, artistId }) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    // FR-015, BPMN: "Ret SystemOne og Back Office" comes before "Godkend shows"
    if (stage === 'coordinator' && (await corrections.openCoordinatorArtistIds(client)).includes(artistId)) {
      throw new HttpError(409, 'conflict', 'Artisten har åbne rettelser. Ret dem i SystemOne, før artisten godkendes.');
    }
    const approved = await showChanges.approve(client, { stage, showIds, artistId, actorUserId });
    // FR-027: an absence the agent approves cancels the show, so it is never "Godkendt"
    if (stage === 'agent') {
      for (const c of approved) if (c.kind === 'missing') await shows.setPresence(client, c.showId, 'cancelled');
    }
    if (approved.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    return { approved: approved.length };
  });
}
