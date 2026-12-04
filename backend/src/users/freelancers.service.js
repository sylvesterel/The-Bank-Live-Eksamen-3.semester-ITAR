import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as freelancers from '../repositories/freelancers.js';
import * as securityEvents from '../repositories/securityEvents.js';
import { changeActive } from './activation.js';
import { normalizeEmail, rethrowEmailConflict } from './email.js';

const notFound = () => new HttpError(404, 'not_found', 'Freelanceren findes ikke');

export function list() {
  return freelancers.list(getPool());
}

export function create(actorUserId, { name, email, phone }) {
  return withTransaction(async (client) => {
    const id = await freelancers
      .insert(client, { name, email: normalizeEmail(email), phone })
      .catch(rethrowEmailConflict);
    await securityEvents.record(client, 'user_created', { actorUserId, subjectUserId: id });
    return freelancers.findById(client, id);
  });
}

export function update(actorUserId, id, { name, email, phone, isActive }) {
  return withTransaction(async (client) => {
    const current = await freelancers.findById(client, id);
    if (!current) throw notFound();

    const changes = { name, email: email && normalizeEmail(email), phone };
    await freelancers.update(client, id, changes).catch(rethrowEmailConflict);
    if (Object.entries(changes).some(([key, value]) => value !== undefined && value !== current[key])) {
      await securityEvents.record(client, 'user_updated', { actorUserId, subjectUserId: id });
    }
    await changeActive(client, actorUserId, current, isActive);
    return freelancers.findById(client, id);
  });
}

// The event is written first with the subject; the DELETE then nulls it, leaving no trail (FR-023)
export function remove(actorUserId, id) {
  return withTransaction(async (client) => {
    if (!(await freelancers.findById(client, id))) throw notFound();
    await securityEvents.record(client, 'freelancer_deleted', { actorUserId, subjectUserId: id });
    await freelancers.remove(client, id);
  });
}
