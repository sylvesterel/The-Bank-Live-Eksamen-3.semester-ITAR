import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { ensureInitialAdmin } from '../src/bootstrap/initialAdmin.js';
import { getConfig, loadConfig } from '../src/config/env.js';
import { getPool, query } from '../src/db/pool.js';
import * as employees from '../src/repositories/employees.js';
import { api, createEmployee, createFreelancer, resetDb, startTestApp } from './helpers.js';

let app;
let call;

before(async () => {
  app = await startTestApp();
  call = api(app.baseUrl);
});
after(() => app.close());
beforeEach(resetDb);

const devLogin = (email) => call('/api/auth/dev-login', { method: 'POST', body: { email } });
const cookieFrom = (res) => res.headers.get('set-cookie').split(';')[0];

const countUsers = async () => (await query('SELECT count(*)::int AS n FROM app_user')).rows[0].n;
const countActiveAdmins = async () =>
  (
    await query(
      `SELECT count(*)::int AS n FROM employee e
       JOIN app_user u ON u.id = e.user_id JOIN role r ON r.id = e.role_id
       WHERE r.key = 'admin' AND u.is_active`,
    )
  ).rows[0].n;

test('ukendt mail giver 401 med neutral besked og opretter ingen bruger', async () => {
  const before = await countUsers();
  const res = await devLogin('ukendt@test.local');
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'unauthorized');
  assert.match(res.body.error.message, /Kontakt en administrator/);
  assert.equal(await countUsers(), before);
});

test('deaktiveret medarbejder får 401', async () => {
  const { email } = await createEmployee({ active: false });
  assert.equal((await devLogin(email)).status, 401);
});

test('en freelancers mail giver 401', async () => {
  const { email } = await createFreelancer();
  assert.equal((await devLogin(email)).status, 401);
});

test('aktiv medarbejder logger ind, ser /api/me og logger ud', async () => {
  const { id, email } = await createEmployee({ role: 'admin' });
  const res = await devLogin(email.toUpperCase());
  assert.equal(res.status, 204);
  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);

  const authed = api(app.baseUrl, cookieFrom(res));
  const me = await authed('/api/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.kind, 'employee');
  assert.equal(me.body.id, id);
  assert.equal(typeof me.body.id, 'number');
  assert.equal(me.body.role, 'admin');
  assert.equal(me.body.roleName, 'Administrator');

  assert.equal((await authed('/api/auth/logout', { method: 'POST' })).status, 204);
  assert.equal((await authed('/api/me')).status, 401);
});

test('anonym GET /api/me giver 401, ikke 400', async () => {
  const res = await call('/api/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'unauthorized');
});

test('loadConfig nægter udviklings-login i produktion', () => {
  const env = {
    DATABASE_URL: 'postgres://x@y/z',
    LOGIN_CODE_SECRET: 'x'.repeat(32),
    FRONTEND_ORIGIN: 'http://localhost',
    SMTP_HOST: 'mail',
    SMTP_PORT: '25',
    MAIL_FROM: 'a@b.c',
    INITIAL_ADMIN_EMAIL: 'a@b.c',
    INITIAL_ADMIN_NAME: 'A',
  };
  assert.doesNotThrow(() => loadConfig({ ...env, NODE_ENV: 'production' }));
  assert.throws(() => loadConfig({ ...env, NODE_ENV: 'production', AUTH_DEV_LOGIN: 'true' }));
});

test('uden authDevLogin findes dev-login ikke (404 i Error-form)', async () => {
  const server = createApp({ ...getConfig(), authDevLogin: false }).listen(0);
  await once(server, 'listening');
  try {
    const res = await api(`http://localhost:${server.address().port}`)('/api/auth/dev-login', {
      method: 'POST',
      body: { email: 'a@test.local' },
    });
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'not_found');
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('ensureInitialAdmin to gange giver præcis én aktiv administrator', async () => {
  await ensureInitialAdmin(getConfig());
  await ensureInitialAdmin(getConfig());
  assert.equal(await countActiveAdmins(), 1);
});

test('ensureInitialAdmin aktiverer og forfremmer en eksisterende medarbejder', async () => {
  const { email, name } = getConfig().initialAdmin;
  const id = await employees.insert(getPool(), { name, email, roleKey: 'employee' });
  await query('UPDATE app_user SET is_active = false WHERE id = $1', [id]);

  await ensureInitialAdmin(getConfig());

  const { rows } = await query(
    `SELECT u.is_active, r.key FROM app_user u
     JOIN employee e ON e.user_id = u.id JOIN role r ON r.id = e.role_id WHERE u.id = $1`,
    [id],
  );
  assert.deepEqual(rows[0], { is_active: true, key: 'admin' });
  assert.equal(await countActiveAdmins(), 1);
});
