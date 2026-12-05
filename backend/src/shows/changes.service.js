import { withTransaction } from '../db/pool.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';

// Logged only when something was approved, so a repeated click leaves no trace (FR-016, FR-037)
export function approve(actorUserId, { stage, showIds, artistId }) {
  return withTransaction(async (client) => {
    const approved = await showChanges.approve(client, { stage, showIds, artistId, actorUserId });
    if (approved.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    return { approved: approved.length };
  });
}
