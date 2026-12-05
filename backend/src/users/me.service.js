import { getPool } from '../db/pool.js';
import * as users from '../repositories/users.js';

// The contract only has role fields for employees, so freelancers get none rather than null
export async function me(userId) {
  const { role, roleName, ...user } = await users.findMe(getPool(), userId);
  return user.kind === 'employee' ? { ...user, role, roleName } : user;
}
