import { getPool, withTransaction } from '../db/pool.js';
import { HttpError, rethrowConflict } from '../http/errors.js';
import * as artists from '../repositories/artists.js';
import * as freelancers from '../repositories/freelancers.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as setups from '../repositories/setups.js';
import * as users from '../repositories/users.js';
import { normalizeEmail, rethrowEmailConflict } from '../users/email.js';
import { parseSystemoneName } from './systemoneName.js';

const memberNotFound = () => new HttpError(404, 'not_found', 'Personen er ikke i setuppet');

export function createSetup(raw) {
  const { systemoneName, artistName, setupName } = parseSystemoneName(raw);
  return withTransaction(async (client) => {
    const artistId = await artists.findOrCreateByName(client, artistName);
    const id = await setups
      .insert(client, { artistId, name: setupName, systemoneName })
      .catch(rethrowConflict('Setuppet findes allerede'));
    return setups.findById(client, id);
  });
}

// An existing freelancer keeps its name and phone; the form only decides who joins the setup
export function addMember(actorUserId, setupId, { name, email, phone, relation }) {
  return withTransaction(async (client) => {
    if (!(await setups.findById(client, setupId))) {
      throw new HttpError(404, 'not_found', 'Setuppet findes ikke');
    }
    const normalized = normalizeEmail(email);
    const [user] = await users.findByEmails(client, [normalized]);
    if (user?.kind === 'employee') throw new HttpError(409, 'conflict', 'Mailen tilhører en medarbejder');

    let freelancerId = user?.id;
    if (!user) {
      freelancerId = await freelancers
        .insert(client, { name, email: normalized, phone })
        .catch(rethrowEmailConflict);
      await securityEvents.record(client, 'user_created', { actorUserId, subjectUserId: freelancerId });
    }
    await setups
      .addMember(client, setupId, freelancerId, relation)
      .catch(rethrowConflict('Personen er allerede i setuppet'));
    return setups.findMember(client, setupId, freelancerId);
  });
}

export async function updateRelation(setupId, freelancerId, relation) {
  if (!(await setups.updateRelation(getPool(), setupId, freelancerId, relation))) throw memberNotFound();
  return setups.findMember(getPool(), setupId, freelancerId);
}

export async function removeMember(setupId, freelancerId) {
  if (!(await setups.removeMember(getPool(), setupId, freelancerId))) throw memberNotFound();
}
