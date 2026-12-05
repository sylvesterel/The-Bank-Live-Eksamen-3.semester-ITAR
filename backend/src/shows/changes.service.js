import { withTransaction } from '../db/pool.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import * as shows from '../repositories/shows.js';
import { correctionsNotice, sendNotice } from './correctionsNotice.js';

// Logged only when something was approved, so a repeated click leaves no trace (FR-016, FR-037).
// Under the import lock: the agent stage ends changes and can cancel shows, which an import plans
// on. The coordinator approves an artist with open corrections too: they are fixed in SystemOne in
// step 3, and sendReady holds the artist back until then, so one approval is enough (FR-024).
export async function approve(actorUserId, { stage, showIds, artistId }) {
  const { approved, notice } = await withTransaction(async (client) => {
    await imports.lock(client);
    const rows = await showChanges.approve(client, { stage, showIds, artistId, actorUserId });
    if (rows.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    if (stage !== 'agent') return { approved: rows.length, notice: null };
    // FR-027: an absence the agent approves cancels the show, so it is never "Godkendt"
    for (const c of rows) if (c.kind === 'missing') await shows.setPresence(client, c.showId, 'cancelled');
    return { approved: rows.length, notice: await correctionsNotice(client, artistId, rows.map((c) => c.roundId)) };
  });
  await sendNotice(notice, artistId);
  return { approved };
}
