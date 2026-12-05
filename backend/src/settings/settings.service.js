import { getPool, withTransaction } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import * as employees from '../repositories/employees.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as settings from '../repositories/settings.js';

export const get = () => settings.get(getPool());

// FR-030: only an active employee; null leaves the coordinator's tasks to the administrators
export function setCoordinator(actorUserId, userId) {
  return withTransaction(async (client) => {
    if (userId !== null && !(await employees.findById(client, userId))?.isActive) {
      throw new HttpError(400, 'bad_request', 'Koordinatoren skal være en aktiv medarbejder');
    }
    await settings.setCoordinator(client, userId);
    await securityEvents.record(client, 'settings_changed', { actorUserId, subjectUserId: userId });
  });
}
