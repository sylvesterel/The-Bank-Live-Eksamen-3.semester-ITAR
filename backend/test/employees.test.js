import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { api, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;
let admin;
let asAdmin;

before(async () => {
  app = await startTestApp();
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  admin = await createEmployee({ role: 'admin' });
  asAdmin = api(app.baseUrl, await sessionFor(admin.id));
});

const asUser = async (user) => api(app.baseUrl, await sessionFor(user.id));
const newEmployee = (email, role = 'employee') => ({ name: 'Ny Medarbejder', email, role });

test('administrator opretter en medarbejder og får 201 med roleName', async () => {
  const res = await asAdmin('/api/employees', {
    method: 'POST',
    body: newEmployee('Ny@Test.local'),
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.email, 'ny@test.local');
  assert.equal(res.body.role, 'employee');
  assert.equal(res.body.roleName, 'Medarbejder');
  assert.equal(res.body.isActive, true);

  const list = await asAdmin('/api/employees');
  assert.equal(list.status, 200);
  assert.ok(list.body.some((e) => e.id === res.body.id));
});

test('samme mail med andre store og små bogstaver giver 409', async () => {
  const res = await asAdmin('/api/employees', {
    method: 'POST',
    body: newEmployee(admin.email.toUpperCase()),
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'conflict');
});

test('en mail, der tilhører en freelancer, giver 409', async () => {
  const freelancer = await createFreelancer();
  const res = await asAdmin('/api/employees', { method: 'POST', body: newEmployee(freelancer.email) });
  assert.equal(res.status, 409);
});

test('rolleændring gælder fra næste forespørgsel', async () => {
  const employee = await createEmployee();
  const asEmployee = await asUser(employee);
  assert.equal((await asEmployee('/api/employees')).status, 403);

  const res = await asAdmin(`/api/employees/${employee.id}`, {
    method: 'PATCH',
    body: { role: 'admin' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.roleName, 'Administrator');
  assert.equal((await asEmployee('/api/employees')).status, 200);
});

test('deaktivering afviser den deaktiveredes eksisterende session med det samme', async () => {
  const employee = await createEmployee();
  const asEmployee = await asUser(employee);
  assert.equal((await asEmployee('/api/me')).status, 200);

  const res = await asAdmin(`/api/employees/${employee.id}`, {
    method: 'PATCH',
    body: { isActive: false },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.isActive, false);
  assert.equal((await asEmployee('/api/me')).status, 401);
});

test('den eneste aktive administrator kan ikke fjerne sin rolle eller deaktivere sig selv', async () => {
  const path = `/api/employees/${admin.id}`;
  for (const body of [{ role: 'employee' }, { isActive: false }]) {
    const res = await asAdmin(path, { method: 'PATCH', body });
    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /mindst én aktiv administrator/);
  }

  await createEmployee({ role: 'admin' });
  const res = await asAdmin(path, { method: 'PATCH', body: { role: 'employee' } });
  assert.equal(res.status, 200);
  assert.equal(res.body.role, 'employee');
});

test('almindelig medarbejder får 403 på POST /api/employees', async () => {
  const asEmployee = await asUser(await createEmployee());
  const res = await asEmployee('/api/employees', { method: 'POST', body: newEmployee('x@test.local') });
  assert.equal(res.status, 403);
  assert.equal(res.body.error.code, 'forbidden');
});

test('ukendt property i body giver 400', async () => {
  const res = await asAdmin('/api/employees', {
    method: 'POST',
    body: { ...newEmployee('y@test.local'), isAdmin: true },
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'bad_request');
});

test('ukendt id giver 404', async () => {
  const res = await asAdmin('/api/employees/999999', { method: 'PATCH', body: { name: 'X' } });
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'not_found');
});
