import * as securityEvents from '../repositories/securityEvents.js';
import * as sessions from '../repositories/sessions.js';
import * as users from '../repositories/users.js';

// Shared by employees and freelancers; deleting sessions makes deactivation take effect at once (FR-014)
export async function changeActive(client, actorUserId, user, isActive) {
  if (isActive === undefined || isActive === user.isActive) return;
  await users.setActive(client, user.id, isActive);
  if (!isActive) await sessions.deleteByUser(client, user.id);
  await securityEvents.record(client, isActive ? 'user_reactivated' : 'user_deactivated', {
    actorUserId,
    subjectUserId: user.id,
  });
}
