import { withTransaction } from '../db/pool.js';
import * as employees from '../repositories/employees.js';

// FR-004: idempotent, so it runs safely on every start
export function ensureInitialAdmin(config) {
  return withTransaction(async (client) => {
    if (await employees.hasActiveAdmin(client)) return;

    const { email, name } = config.initialAdmin;
    const existing = await employees.findByEmail(client, email);
    if (!existing) {
      await employees.insert(client, { name, email, roleKey: 'admin' });
    } else if (existing.kind === 'employee') {
      await employees.makeActiveAdmin(client, existing.userId);
    } else {
      throw new Error('INITIAL_ADMIN_EMAIL tilhører en freelancer');
    }
  });
}
