import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;
let asEmployee;
let asAdmin;

before(async () => {
  app = await startTestApp();
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  asEmployee = api(app.baseUrl, await sessionFor((await createEmployee()).id));
  asAdmin = api(app.baseUrl, await sessionFor((await createEmployee({ role: 'admin' })).id));
});

const newFreelancer = (email) => ({ name: 'Ny Freelancer', email, phone: '+45 11223344' });

test('medarbejder opretter en freelancer og får 201', async () => {
  const res = await asEmployee('/api/freelancers', {
    method: 'POST',
    body: newFreelancer('Fri@Test.local'),
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.email, 'fri@test.local');
  assert.equal(res.body.phone, '+45 11223344');
  assert.equal(res.body.isActive, true);

  const list = await asEmployee('/api/freelancers');
  assert.equal(list.status, 200);
  assert.deepEqual(
    list.body.map((f) => f.id),
    [res.body.id],
  );
});

test('en mail, der tilhører en medarbejder, giver 409', async () => {
  const employee = await createEmployee();
  const res = await asEmployee('/api/freelancers', { method: 'POST', body: newFreelancer(employee.email) });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'conflict');
});

test('ugyldig telefon giver 400', async () => {
  const res = await asEmployee('/api/freelancers', {
    method: 'POST',
    body: { ...newFreelancer('tlf@test.local'), phone: 'ring til mig' },
  });
  assert.equal(res.status, 400);
});

test('PATCH af telefon og navn giver 200', async () => {
  const { id } = await createFreelancer();
  const res = await asEmployee(`/api/freelancers/${id}`, {
    method: 'PATCH',
    body: { name: 'Nyt Navn', phone: '+45 99887766' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.name, 'Nyt Navn');
  assert.equal(res.body.phone, '+45 99887766');
});

test('ukendt id giver 404', async () => {
  const res = await asEmployee('/api/freelancers/999999', { method: 'PATCH', body: { name: 'X' } });
  assert.equal(res.status, 404);
});

test('deaktivering sletter freelancerens sessioner', async () => {
  const freelancer = await createFreelancer();
  const asFreelancer = api(app.baseUrl, await sessionFor(freelancer.id));
  assert.equal((await asFreelancer('/api/me')).status, 200);

  const res = await asEmployee(`/api/freelancers/${freelancer.id}`, {
    method: 'PATCH',
    body: { isActive: false },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.isActive, false);
  assert.equal((await asFreelancer('/api/me')).status, 401);
  const { rowCount } = await query('SELECT 1 FROM session WHERE user_id = $1', [freelancer.id]);
  assert.equal(rowCount, 0);
});

test('medarbejder får 403 på DELETE', async () => {
  const { id } = await createFreelancer();
  const res = await asEmployee(`/api/freelancers/${id}`, { method: 'DELETE' });
  assert.equal(res.status, 403);
});

test('administrator sletter permanent, og hændelser mister referencen (GDPR)', async () => {
  const { id } = await createFreelancer();
  await asAdmin(`/api/freelancers/${id}`, { method: 'PATCH', body: { phone: '+45 10101010' } });

  const res = await asAdmin(`/api/freelancers/${id}`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal((await query('SELECT 1 FROM app_user WHERE id = $1', [id])).rowCount, 0);

  const events = await query(
    `SELECT t.key, e.subject_user_id FROM security_event e
     JOIN security_event_type t ON t.id = e.type_id
     WHERE t.key IN ('user_updated', 'freelancer_deleted')`,
  );
  assert.deepEqual(events.rows.map((r) => r.key).sort(), ['freelancer_deleted', 'user_updated']);
  assert.ok(events.rows.every((r) => r.subject_user_id === null));
});

test('freelancer-session får 403 på GET /api/freelancers', async () => {
  const freelancer = await createFreelancer();
  const asFreelancer = api(app.baseUrl, await sessionFor(freelancer.id));
  assert.equal((await asFreelancer('/api/freelancers')).status, 403);
});
