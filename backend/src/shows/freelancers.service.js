import { withTransaction } from '../db/pool.js';
import { HttpError, rethrowConflict } from '../http/errors.js';
import * as answers from '../repositories/answers.js';
import * as imports from '../repositories/imports.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as showFreelancers from '../repositories/showFreelancers.js';
import * as shows from '../repositories/shows.js';

// Under the import lock, so the sync never interleaves with an import copying the same shows
export function sync(showId, actorUserId) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    const counts = await showFreelancers.syncShow(client, showId);
    if (!counts) throw new HttpError(404, 'not_found', 'Showet findes ikke');
    await securityEvents.record(client, 'show_freelancers_synced', { actorUserId });
    return counts;
  });
}

async function editShow(showId, actorUserId, edit) {
  return withTransaction(async (client) => {
    await imports.lock(client);
    if (!(await shows.findById(client, showId))) throw new HttpError(404, 'not_found', 'Showet findes ikke');
    const result = await edit(client);
    await securityEvents.record(client, 'show_freelancers_edited', { actorUserId });
    return result;
  });
}

// A hand-made change marks the show, so the artist's mass update leaves it alone (FR-048)
export function add(showId, { freelancerId, relation }, actorUserId) {
  return editShow(showId, actorUserId, async (client) => {
    const added = await showFreelancers
      .add(client, { showId, freelancerId, relation: relation.trim(), actorUserId })
      .catch(rethrowConflict('Freelanceren er allerede på showet'));
    if (!added) throw new HttpError(400, 'bad_request', 'Vælg en aktiv freelancer');
    return showFreelancers.findMember(client, showId, freelancerId);
  });
}

export function remove(showId, freelancerId, actorUserId) {
  return editShow(showId, actorUserId, async (client) => {
    if (!(await showFreelancers.remove(client, { showId, freelancerId, actorUserId }))) {
      throw new HttpError(404, 'not_found', 'Freelanceren er ikke på showet');
    }
  });
}

// 003 FR-025: one step instead of remove and add, so the show is never without the role. The old freelancer
// leaves as any removal does (FR-020). The production manager has arranged the new one, who counts as "Kan" at
// once and is never asked (FR-027).
export function replace(showId, oldId, { freelancerId, relation }, actorUserId) {
  return editShow(showId, actorUserId, async (client) => {
    if (!(await showFreelancers.remove(client, { showId, freelancerId: oldId, actorUserId }))) {
      throw new HttpError(404, 'not_found', 'Freelanceren er ikke på showet');
    }
    const added = await showFreelancers
      .add(client, { showId, freelancerId, relation: relation.trim(), actorUserId })
      .catch(rethrowConflict('Freelanceren er allerede på showet'));
    if (!added) throw new HttpError(400, 'bad_request', 'Vælg en aktiv freelancer');
    await answers.acceptFor(client, showId, freelancerId, actorUserId);
    await securityEvents.record(client, 'show_freelancer_replaced', { actorUserId, subjectUserId: freelancerId });
    return showFreelancers.findMember(client, showId, freelancerId);
  });
}

// 003 FR-027: "Kan" for a freelancer on the show, registered by an employee, fx after a call. Not a change of the
// show's freelancers, so the show is not marked as edited by hand.
export function accept(showId, freelancerId, actorUserId) {
  return withTransaction(async (client) => {
    if (!(await answers.acceptFor(client, showId, freelancerId, actorUserId))) {
      throw new HttpError(404, 'not_found', 'Freelanceren er ikke på showet');
    }
    await securityEvents.record(client, 'show_answer_registered', { actorUserId, subjectUserId: freelancerId });
  });
}
