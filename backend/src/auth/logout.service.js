import { withTransaction } from '../db/pool.js';
import * as securityEvents from '../repositories/securityEvents.js';
import * as sessions from '../repositories/sessions.js';

export function logout(tokenHash, userId) {
  return withTransaction(async (client) => {
    await sessions.deleteByToken(client, tokenHash);
    await securityEvents.record(client, 'logout', { actorUserId: userId, subjectUserId: userId });
  });
}
