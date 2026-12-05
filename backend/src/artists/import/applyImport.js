import { withTransaction } from '../../db/pool.js';
import { HttpError, rethrowConflict } from '../../http/errors.js';
import * as artists from '../../repositories/artists.js';
import * as freelancers from '../../repositories/freelancers.js';
import * as imports from '../../repositories/imports.js';
import * as securityEvents from '../../repositories/securityEvents.js';
import * as setups from '../../repositories/setups.js';
import * as users from '../../repositories/users.js';
import { parseSystemoneName } from '../systemoneName.js';
import { readPlan } from './planImport.js';

const CHANGED = 'Data er ændret siden forhåndsvisningen. Upload filen igen.';

async function idsFor(client, emails, systemoneNames) {
  const artistNames = [...new Set(systemoneNames.map((name) => parseSystemoneName(name).artistName))];
  const setupIds = new Map((await setups.findByArtistNames(client, artistNames)).map((s) => [s.systemoneName, s.id]));
  const userIds = new Map((await users.findByEmails(client, emails)).map((u) => [u.email, u.id]));
  return { setup: (name) => setupIds.get(name), user: (email) => userIds.get(email) };
}

// No mail is sent from here (FR-037), and is_active is never touched (FR-036)
async function execute(client, changes, actorUserId) {
  for (const systemoneName of changes.newSetups) {
    const { artistName, setupName } = parseSystemoneName(systemoneName);
    const artistId = await artists.findOrCreateByName(client, artistName);
    await setups.insert(client, { artistId, name: setupName, systemoneName });
  }
  for (const freelancer of changes.newFreelancers) {
    const id = await freelancers.insert(client, freelancer);
    await securityEvents.record(client, 'user_created', { actorUserId, subjectUserId: id });
  }

  const { updatedFreelancers, addedMembers, changedRelations, removedMembers } = changes;
  const members = [...addedMembers, ...changedRelations, ...removedMembers];
  const ids = await idsFor(
    client,
    [...updatedFreelancers, ...members].map((m) => m.email),
    members.map((m) => m.systemoneName),
  );
  for (const { email, name, phone } of updatedFreelancers) {
    await freelancers.update(client, ids.user(email), { name: name?.to, phone: phone?.to });
    await securityEvents.record(client, 'user_updated', { actorUserId, subjectUserId: ids.user(email) });
  }
  for (const m of addedMembers) await setups.addMember(client, ids.setup(m.systemoneName), ids.user(m.email), m.relation);
  for (const m of changedRelations) {
    await setups.updateRelation(client, ids.setup(m.systemoneName), ids.user(m.email), m.relation);
  }
  for (const m of removedMembers) await setups.removeMember(client, ids.setup(m.systemoneName), ids.user(m.email));
}

// The plan is recomputed under the lock; the token proves it is the one the employee approved (FR-035)
export function applyImport(buffer, token, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const { token: current, summary, changes, errors } = await readPlan(client, buffer);
    if (errors.length) throw new HttpError(400, 'bad_request', 'Filen har ugyldige rækker. Ret dem, og upload igen.');
    if (current !== token) throw new HttpError(409, 'conflict', CHANGED);
    // A manual change committed after the plan was read can still collide with it
    await execute(client, changes, actorUserId).catch(rethrowConflict(CHANGED));
    await securityEvents.record(client, 'artists_imported', { actorUserId });
    return summary;
  });
}
