import { getConfig } from '../config/env.js';
import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as employees from '../repositories/employees.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';
import { switchRounds } from '../rounds/advance.js';
import { syncIn } from '../systemone/sync.service.js';

export const get = () => settings.get(getPool());

// Turning automatic on runs the first sync, which links the shows to SystemOne's, in the same transaction: without an
// answer nothing is saved, so automatic is never on without SystemOne. Returns that sync's result, or null.
async function switchAutomatic(client, automatic, actorUserId) {
  if (automatic === (await settings.get(client)).automatic) return null;
  if (automatic && !getConfig().systemone) throw new HttpError(409, 'conflict', 'SystemOne er ikke sat op på serveren');
  await settings.setAutomatic(client, automatic);
  await switchRounds(client, automatic);
  return automatic ? syncIn(client, { actorUserId }) : null;
}

// Only what is given changes. FR-030: only an active employee; null leaves the coordinator's tasks to the administrators.
export function update(actorUserId, { responsibleCoordinatorUserId: userId, automatic, roundIntervalWeeks }) {
  return withTransaction(async (client) => {
    // Before any setting is written, since a sync holds the lock and then writes the settings
    if (automatic !== undefined) await imports.lock(client);
    if (userId !== undefined) {
      if (userId !== null && !(await employees.findById(client, userId))?.isActive) {
        throw new HttpError(400, 'bad_request', 'Koordinatoren skal være en aktiv medarbejder');
      }
      await settings.setCoordinator(client, userId);
    }
    if (roundIntervalWeeks !== undefined) await settings.setRoundInterval(client, roundIntervalWeeks);
    const synced = automatic === undefined ? null : await switchAutomatic(client, automatic, actorUserId);
    await securityEvents.record(client, 'settings_changed', { actorUserId, subjectUserId: userId ?? null });
    return synced;
  });
}
