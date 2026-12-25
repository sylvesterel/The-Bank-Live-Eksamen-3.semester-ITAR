import { withTransaction } from '../db/pool.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showChanges from '../repositories/showChanges.js';
import * as shows from '../repositories/shows.js';
import { advance } from '../rounds/advance.js';
import { requireManual } from '../rounds/rounds.service.js';
import { correctionsNotice, sendNotice } from './correctionsNotice.js';

// Logged only when something was approved, so a repeated click leaves no trace (FR-016, FR-037).
// Under the import lock: the agent stage ends changes and can cancel shows, which an import plans
// on. The coordinator approves an artist with open corrections too: they stand on the show already and
// are fixed in SystemOne in parallel, so they hold no artist back (FR-024). An automatic round has the coordinator's one
// approval instead (automatic.service.js), and an agent's approval may send the artist on to production.
export async function approve(actorUserId, { stage, showIds, artistId }, now = new Date()) {
  const { approved, notice } = await withTransaction(async (client) => {
    await imports.lock(client);
    if (stage === 'coordinator') await requireManual(client);
    const rows = await showChanges.approve(client, { stage, showIds, artistId, actorUserId });
    if (rows.length) await securityEvents.record(client, 'show_changes_approved', { actorUserId });
    if (stage !== 'agent') return { approved: rows.length, notice: null };
    // FR-027: an absence the agent approves cancels the show, so it is never "Godkendt"
    for (const c of rows) if (c.kind === 'missing') await shows.setPresence(client, c.showId, 'cancelled');
    const notice = await correctionsNotice(client, artistId, rows.map((c) => c.roundId));
    await advance(client, now);
    return { approved: rows.length, notice };
  });
  await sendNotice(notice, artistId);
  return { approved };
}
