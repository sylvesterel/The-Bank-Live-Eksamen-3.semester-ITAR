import { withTransaction } from '../db/pool.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import * as shows from '../repositories/shows.js';

// Logged only when something was approved, so a repeated click leaves no trace (FR-016, FR-037)
export function approve(actorUserId, { stage, showIds, artistId }) {
  return withTransaction(async (client) => {
    // The agent stage ends changes and can cancel shows, which an import plans on
    if (stage === 'agent') await imports.lock(client);
    const approved = await showChanges.approve(client, { stage, showIds, artistId, actorUserId });
    // FR-027: an absence the agent approves cancels the show, so it is never "Godkendt"
    if (stage === 'agent') {
      for (const c of approved) if (c.kind === 'missing') await shows.setPresence(client, c.showId, 'cancelled');
    }
    if (approved.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    return { approved: approved.length };
  });
}
