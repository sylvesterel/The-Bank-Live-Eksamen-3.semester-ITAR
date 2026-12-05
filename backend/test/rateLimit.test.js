import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { getConfig } from '../src/config/env.js';
import { api, createEmployee, resetDb, sessionFor, startTestApp } from './helpers.js';

const LIMIT = 2;
let shared;
let server;
let call;

before(async () => {
  shared = await startTestApp(); // migrates; its pool is shared with the per-test servers
});
after(() => shared.close());

// A fresh app per test, so the in-memory limiter counters start at zero.
beforeEach(async () => {
  await resetDb();
  server?.closeAllConnections();
  server?.close();
  server = createApp(getConfig(), { authIpLimit: LIMIT }).listen(0);
  await once(server, 'listening');
  call = api(`http://localhost:${server.address().port}`);
});
after(() => {
  server.closeAllConnections();
  server.close();
});

const devLogin = (email) => call('/api/auth/dev-login', { method: 'POST', body: { email } });

test('vellykkede logins tæller ikke mod IP-grænsen', async () => {
  const admin = await createEmployee({ role: 'admin' });
  for (let i = 0; i < LIMIT + 2; i++) assert.equal((await devLogin(admin.email)).status, 204);
});

test('mislykkede logins blokeres efter grænsen', async () => {
  for (let i = 0; i < LIMIT; i++) assert.equal((await devLogin('ukendt@test.local')).status, 401);
  const blocked = await devLogin('ukendt@test.local');
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'too_many_requests');
});

test('log ud er ikke rate-limited', async () => {
  const admin = await createEmployee({ role: 'admin' });
  const port = server.address().port;
  for (let i = 0; i < LIMIT + 2; i++) {
    const res = await api(`http://localhost:${port}`, await sessionFor(admin.id))('/api/auth/logout', { method: 'POST' });
    assert.equal(res.status, 204);
  }
});

test('kodeanmodninger tæller alle kald, da svaret altid er 202', async () => {
  const request = () => call('/api/auth/freelancer/code', { method: 'POST', body: { email: 'x@test.local' } });
  for (let i = 0; i < LIMIT; i++) assert.equal((await request()).status, 202);
  assert.equal((await request()).status, 429);
});
