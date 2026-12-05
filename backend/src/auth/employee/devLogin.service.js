import { withTransaction } from '../../db/pool.js';
import { HttpError } from '../../http/errors.js';
import * as securityEvents from '../../repositories/securityEvents.js';
import * as users from '../../repositories/users.js';
import { normalizeEmail } from '../../users/email.js';

// Entra ID will replace only this module; it returns the same userId for the route to start a session
export async function devLogin(email) {
  const userId = await withTransaction(async (client) => {
    const user = await users.findActiveByEmail(client, normalizeEmail(email), 'employee');
    await securityEvents.record(client, user ? 'login_succeeded' : 'login_failed', {
      subjectUserId: user?.id ?? null,
    });
    return user?.id;
  });
  // Thrown after commit, so the failed attempt stays in the security log
  if (!userId) throw new HttpError(401, 'unauthorized', 'Du har ikke adgang. Kontakt en administrator.');
  return userId;
}
