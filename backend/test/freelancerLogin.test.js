import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import {
  api,
  clearMail,
  createEmployee,
  createFreelancer,
  latestMail,
  resetDb,
  startTestApp,
} from './helpers.js';

let app;
let call;
let freelancer;

before(async () => {
  app = await startTestApp();
  call = api(app.baseUrl);
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  await clearMail();
  freelancer = await createFreelancer();
});

async function waitFor(fn, what) {
  const deadline = Date.now() + 3000;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timeout: ${what}`);
    await sleep(50);
  }
}

const count = async (sql, params) => (await query(sql, params)).rows[0].n;
const requestedEvents = () =>
  count(`SELECT count(*)::int AS n FROM security_event e
         JOIN security_event_type t ON t.id = e.type_id WHERE t.key = 'login_code_requested'`);
const codeRows = () => count('SELECT count(*)::int AS n FROM login_code');

// The route answers before the work is done, so wait until the request has been handled
async function requestCode(email) {
  const before = await requestedEvents();
  const res = await call('/api/auth/freelancer/code', { method: 'POST', body: { email } });
  assert.equal(res.status, 202);
  await waitFor(async () => (await requestedEvents()) > before, 'kodeanmodning');
}

async function codeFor(email) {
  await clearMail();
  await requestCode(email);
  const mail = await waitFor(async () => {
    const m = await latestMail();
    return m?.To?.[0]?.Address === email && m;
  }, 'mail');
  return { code: mail.Text.match(/\b\d{6}\b/)[0], mail };
}

const verify = (email, code) =>
  call('/api/auth/freelancer/verify', { method: 'POST', body: { email, code } });
const wrong = (code) => (code === '000000' ? '111111' : '000000');

test('kode på mail, login, /api/me, og koden kan ikke genbruges', async () => {
  const { code, mail } = await codeFor(freelancer.email);
  assert.match(mail.Text, /10 minutter/);

  const res = await verify(freelancer.email, code);
  assert.equal(res.status, 204);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const me = await api(app.baseUrl, cookie)('/api/me');
  assert.equal(me.body.kind, 'freelancer');
  assert.equal(me.body.id, freelancer.id);

  assert.equal((await verify(freelancer.email, code)).status, 401);
});

test('5 forkerte koder gør den rigtige kode ugyldig', async () => {
  const { code } = await codeFor(freelancer.email);
  for (let i = 0; i < 5; i++) {
    const res = await verify(freelancer.email, wrong(code));
    assert.equal(res.status, 401);
    assert.equal(res.body.error.message, 'Koden er forkert eller udløbet');
  }
  assert.equal((await verify(freelancer.email, code)).status, 401);
});

test('5 parallelle forkerte forsøg kan ikke omgå grænsen', async () => {
  const { code } = await codeFor(freelancer.email);
  await Promise.all(Array.from({ length: 5 }, () => verify(freelancer.email, wrong(code))));
  const attempts = await count('SELECT max(failed_attempts)::int AS n FROM login_code');
  assert.ok(attempts <= 5);
  assert.equal((await verify(freelancer.email, code)).status, 401);
});

test('en ny kode ugyldiggør den gamle', async () => {
  const { code: first } = await codeFor(freelancer.email);
  const { code: second } = await codeFor(freelancer.email);
  if (first !== second) assert.equal((await verify(freelancer.email, first)).status, 401);
  assert.equal((await verify(freelancer.email, second)).status, 204);
});

test('4. anmodning inden for 15 minutter giver 202, men ingen ny kode', async () => {
  for (let i = 0; i < 3; i++) await requestCode(freelancer.email);
  assert.equal(await codeRows(), 3);
  await requestCode(freelancer.email);
  assert.equal(await codeRows(), 3);
});

test('ukendt, deaktiveret og medarbejders mail giver 202 uden kode', async () => {
  const inactive = await createFreelancer({ active: false });
  const employee = await createEmployee();
  for (const email of ['ukendt@test.local', inactive.email, employee.email]) {
    await requestCode(email);
  }
  assert.equal(await codeRows(), 0);
  assert.equal(await latestMail(), null);
});

test('verificering med ukendt mail giver 401', async () => {
  assert.equal((await verify('ukendt@test.local', '123456')).status, 401);
});

test('en kode ældre end 10 minutter giver 401', async () => {
  const { code } = await codeFor(freelancer.email);
  await query("UPDATE login_code SET created_at = now() - interval '11 minutes'");
  assert.equal((await verify(freelancer.email, code)).status, 401);
});

test('en freelancer, der deaktiveres efter kodeanmodning, får 401', async () => {
  const { code } = await codeFor(freelancer.email);
  await query('UPDATE app_user SET is_active = false WHERE id = $1', [freelancer.id]);
  assert.equal((await verify(freelancer.email, code)).status, 401);
});

test('freelancer får 403 på interne lister', async () => {
  const { code } = await codeFor(freelancer.email);
  const cookie = (await verify(freelancer.email, code)).headers.get('set-cookie').split(';')[0];
  const asFreelancer = api(app.baseUrl, cookie);
  assert.equal((await asFreelancer('/api/freelancers')).status, 403);
  assert.equal((await asFreelancer('/api/employees')).status, 403);
});

test('sikkerhedsloggen har anmodning og login, men aldrig koden', async () => {
  const { code } = await codeFor(freelancer.email);
  await verify(freelancer.email, code);
  const { rows } = await query(
    // occurred_at is left out, since its microseconds could match six digits by chance
    `SELECT t.key, (to_jsonb(e) - 'occurred_at')::text AS raw FROM security_event e
     JOIN security_event_type t ON t.id = e.type_id`,
  );
  const keys = rows.map((r) => r.key);
  assert.ok(keys.includes('login_code_requested'));
  assert.ok(keys.includes('login_succeeded'));
  assert.ok(rows.every((r) => !r.raw.includes(code)));
});
