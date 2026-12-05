import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as employees from '../repositories/employees.js';
import * as securityEvents from '../repositories/securityEvents.js';
import { changeActive } from './activation.js';
import { normalizeEmail, rethrowEmailConflict } from './email.js';

export function list() {
  return employees.list(getPool());
}

export function options() {
  return employees.listActiveOptions(getPool());
}

export function create(actorUserId, { name, email, role }) {
  return withTransaction(async (client) => {
    const id = await employees
      .insert(client, { name, email: normalizeEmail(email), roleKey: role })
      .catch(rethrowEmailConflict);
    await securityEvents.record(client, 'user_created', { actorUserId, subjectUserId: id });
    return employees.findById(client, id);
  });
}

export function update(actorUserId, id, { name, role, isActive }) {
  return withTransaction(async (client) => {
    const mayRemoveAdmin = role !== undefined || isActive !== undefined;
    // Taken before reading, so concurrent demotions are serialized and the check below sees both (FR-019)
    if (mayRemoveAdmin) await employees.lockActiveAdmins(client);

    const current = await employees.findById(client, id);
    if (!current) throw new HttpError(404, 'not_found', 'Medarbejderen findes ikke');

    const event = { actorUserId, subjectUserId: id };
    await employees.update(client, id, { name, roleKey: role });
    if (name !== undefined && name !== current.name) {
      await securityEvents.record(client, 'user_updated', event);
    }
    if (role !== undefined && role !== current.role) {
      await securityEvents.record(client, 'role_changed', event);
    }
    await changeActive(client, actorUserId, current, isActive);

    if (mayRemoveAdmin && !(await employees.hasActiveAdmin(client))) {
      throw new HttpError(409, 'conflict', 'Der skal være mindst én aktiv administrator');
    }
    return employees.findById(client, id);
  });
}
