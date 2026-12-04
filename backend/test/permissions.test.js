import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { api, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

// SC-005: every protected operation in openapi.yaml against the "Rettigheder" table in spec.md
let app;

before(async () => {
  app = await startTestApp();
  await resetDb();
});
after(() => app.close());

let n = 0;
const uniqueEmail = () => `perm${++n}.${Date.now()}@test.local`;

const actors = {
  anonym: async () => undefined,
  freelancer: async () => sessionFor((await createFreelancer()).id),
  medarbejder: async () => sessionFor((await createEmployee()).id),
  administrator: async () => sessionFor((await createEmployee({ role: 'admin' })).id),
};

const operations = [
  {
    method: 'POST',
    path: '/api/auth/logout',
    expect: { anonym: 401, freelancer: 204, medarbejder: 204, administrator: 204 },
  },
  {
    method: 'GET',
    path: '/api/me',
    expect: { anonym: 401, freelancer: 200, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'GET',
    path: '/api/employees',
    expect: { anonym: 401, freelancer: 403, medarbejder: 403, administrator: 200 },
  },
  {
    method: 'POST',
    path: '/api/employees',
    body: () => ({ name: 'Ny', email: uniqueEmail(), role: 'employee' }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 403, administrator: 201 },
  },
  {
    method: 'PATCH',
    path: '/api/employees/:id',
    target: createEmployee,
    body: () => ({ name: 'Nyt navn' }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 403, administrator: 200 },
  },
  {
    method: 'GET',
    path: '/api/freelancers',
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'POST',
    path: '/api/freelancers',
    body: () => ({ name: 'Ny', email: uniqueEmail(), phone: '+45 12345678' }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 201, administrator: 201 },
  },
  {
    method: 'PATCH',
    path: '/api/freelancers/:id',
    target: createFreelancer,
    body: () => ({ phone: '+45 87654321' }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'DELETE',
    path: '/api/freelancers/:id',
    target: createFreelancer,
    expect: { anonym: 401, freelancer: 403, medarbejder: 403, administrator: 204 },
  },
];

for (const op of operations) {
  for (const [actor, status] of Object.entries(op.expect)) {
    test(`${actor}: ${op.method} ${op.path} → ${status}`, async () => {
      const call = api(app.baseUrl, await actors[actor]());
      // A fresh target per call, since PATCH and DELETE change it
      const path = op.target ? op.path.replace(':id', (await op.target()).id) : op.path;
      const res = await call(path, { method: op.method, body: op.body?.() });
      assert.equal(res.status, status);
    });
  }
}
