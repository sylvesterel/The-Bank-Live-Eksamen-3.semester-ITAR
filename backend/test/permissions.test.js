import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { previewImport } from '../src/artists/import/planImport.js';
import {
  api,
  createEmployee,
  createFreelancer,
  createMember,
  createSetup,
  resetDb,
  sessionFor,
  startTestApp,
} from './helpers.js';

// SC-005: every protected operation in openapi.yaml against the "Rettigheder" table in spec.md
let app;

before(async () => {
  app = await startTestApp();
  await resetDb();
});
after(() => app.close());

let n = 0;
const uniqueEmail = () => `perm${++n}.${Date.now()}@test.local`;

const importFile = () =>
  Buffer.from(`Artist;Navn;Email;Telefon;Relation\nImport ${++n} - Band;Ny;${uniqueEmail()};12345678;Bassist`);
// apply needs the token of the very file it receives, and the file must be new each time
const plannedImport = async () => {
  const file = importFile();
  return { file, token: (await previewImport(file)).token };
};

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
  {
    method: 'GET',
    path: '/api/artists',
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'GET',
    path: '/api/artists/:artistId',
    target: createSetup,
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'POST',
    path: '/api/setups',
    body: () => ({ systemoneName: `Artist ${++n} - Band` }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 201, administrator: 201 },
  },
  {
    method: 'POST',
    path: '/api/setups/:id/members',
    target: createSetup,
    body: () => ({ name: 'Ny', email: uniqueEmail(), phone: '+45 12345678', relation: 'Bassist' }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 201, administrator: 201 },
  },
  {
    method: 'PATCH',
    path: '/api/setups/:id/members/:freelancerId',
    target: createMember,
    body: () => ({ relation: 'Trommeslager' }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'DELETE',
    path: '/api/setups/:id/members/:freelancerId',
    target: createMember,
    expect: { anonym: 401, freelancer: 403, medarbejder: 204, administrator: 204 },
  },
  {
    method: 'POST',
    path: '/api/artist-imports/preview',
    type: 'text/csv',
    body: importFile,
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
  {
    method: 'POST',
    path: '/api/artist-imports/apply?token=:token',
    type: 'text/csv',
    target: plannedImport,
    body: (target) => target.file,
    expect: { anonym: 401, freelancer: 403, medarbejder: 200, administrator: 200 },
  },
];

for (const op of operations) {
  for (const [actor, status] of Object.entries(op.expect)) {
    test(`${actor}: ${op.method} ${op.path} → ${status}`, async () => {
      const call = api(app.baseUrl, await actors[actor]());
      // A fresh target per call, since PATCH and DELETE change it
      const target = await op.target?.();
      const path = op.path.replace(/:(\w+)/g, (_, key) => target[key]);
      const res = await call(path, { method: op.method, body: op.body?.(target), type: op.type });
      assert.equal(res.status, status);
    });
  }
}
