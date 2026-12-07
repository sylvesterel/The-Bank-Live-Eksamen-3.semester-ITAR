import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import {
  CODE_MAX_ATTEMPTS,
  CODE_REQUEST_WINDOW_MIN,
  CODE_REQUESTS_PER_WINDOW,
  CODE_RETENTION_HOURS,
  CODE_TTL_MIN,
} from '../../config/auth.js';
import { getConfig } from '../../config/env.js';
import { withTransaction } from '../../db/pool.js';
import { HttpError } from '../../http/errors.js';
import { loginCodeMail } from '../../mail/loginCodeMail.js';
import { sendMail } from '../../mail/sendMail.js';
import * as freelancers from '../../repositories/freelancers.js';
import * as loginCodes from '../../repositories/loginCodes.js';
import * as securityEvents from '../../repositories/securityEvents.js';
import * as users from '../../repositories/users.js';
import { normalizeEmail } from '../../users/email.js';

// Keyed, so a leaked table cannot be brute-forced over the million possible codes
const hashCode = (code) => createHmac('sha256', getConfig().loginCodeSecret).update(code).digest();

export async function requestCode(email) {
  const to = normalizeEmail(email);
  const code = await withTransaction(async (client) => {
    const user = await users.findActiveByEmail(client, to, 'freelancer');
    if (!user) {
      await securityEvents.record(client, 'login_code_requested');
      return null;
    }
    await freelancers.lock(client, user.id);
    await securityEvents.record(client, 'login_code_requested', { subjectUserId: user.id });
    if ((await loginCodes.countSince(client, user.id, CODE_REQUEST_WINDOW_MIN)) >= CODE_REQUESTS_PER_WINDOW) {
      return null;
    }
    await loginCodes.deleteOlderThan(client, user.id, CODE_RETENTION_HOURS);
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await loginCodes.insert(client, user.id, hashCode(code));
    return code;
  });
  // After commit, so a mail is never sent for a code that was rolled back
  if (code) await sendMail({ to, ...loginCodeMail(code) });
}

export async function verifyCode(email, code) {
  const userId = await withTransaction(async (client) => {
    const user = await users.findActiveByEmail(client, normalizeEmail(email), 'freelancer');
    const latest = user && (await loginCodes.latestForUpdate(client, user.id));
    const usable =
      latest &&
      latest.usedAt === null &&
      latest.failedAttempts < CODE_MAX_ATTEMPTS &&
      latest.ageSeconds < CODE_TTL_MIN * 60;

    if (usable && timingSafeEqual(latest.codeHash, hashCode(code))) {
      await loginCodes.markUsed(client, latest.id);
      await securityEvents.record(client, 'login_succeeded', { subjectUserId: user.id });
      return user.id;
    }
    if (usable) await loginCodes.incrementFailed(client, latest.id);
    await securityEvents.record(client, 'login_failed', { subjectUserId: user?.id ?? null });
    return null;
  });
  // Thrown after commit, so the failed attempt and its count are kept; one message for every cause
  if (!userId) throw new HttpError(401, 'unauthorized', 'Koden er forkert eller udløbet');
  return userId;
}
