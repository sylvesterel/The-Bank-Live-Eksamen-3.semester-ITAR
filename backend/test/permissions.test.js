import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { previewImport } from '../src/artists/import/planImport.js';
import { getPool, query } from '../src/db/pool.js';
import { upsertOpen } from '../src/repositories/corrections.js';
import { insert as insertMissingShow } from '../src/repositories/missingShows.js';
import { previewShowImport } from '../src/shows/import/planShowImport.js';
import {
  api,
  closeActiveRound,
  createEmployee,
  createFreelancer,
  createMember,
  createSetup,
  createShow,
  resetDb,
  sessionFor,
  setCoordinator,
  startTestApp,
} from './helpers.js';

// SC-005 (001) and SC-007 (002): every protected operation in openapi.yaml against the permission
// tables in the specs
let app;
let coordinator;

before(async () => {
  app = await startTestApp();
  await resetDb();
  // "Send til agenter" answers 409 without one
  coordinator = await createEmployee();
  await setCoordinator(coordinator.id);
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

// A new artist, venue and city each time, so the row never looks like an earlier show
const SHOW_HEADER = 'Venue;By;Start Dato;Slut Dato;Tidspunkt;Setlængde;Artist;Setup;Noter;Scene;Status;Honorar;Breakeven;Valuta;Synlighed';
const showFile = () =>
  Buffer.from(`${SHOW_HEADER}\nVenue ${++n};By ${n};01.06.2031;;20.00;;Perm ${n} - Band;Band;;;Bekræftet;1000;;DKK;IE-`);
const plannedShowImport = async () => {
  await closeActiveRound();
  const file = showFile();
  return { file, token: (await previewShowImport(file)).token };
};
// A show is corrected only in the round's review: here with a new change awaiting the coordinator
const showInReview = async () => {
  const show = await createShow();
  await query(
    "WITH i AS (INSERT INTO show_import DEFAULT VALUES RETURNING id) INSERT INTO show_change (show_id, import_id, kind) SELECT $1, id, 'new' FROM i",
    [show.id],
  );
  return show;
};
const openCorrection = async () => {
  const { id: showId } = await createShow();
  const correction = { showId, field: 'city', systemoneValue: 'Testby', correctedValue: 'Andenby', createdBy: null, applied: false };
  return { id: await upsertOpen(getPool(), correction) };
};
const missingShow = (target) => ({ artistId: target.artistId, startDate: '2031-01-01' });
const openMissingShow = async () => {
  const report = { ...missingShow(await createSetup()), venue: null, city: null, note: null, createdBy: null };
  return { id: await insertMissingShow(getPool(), report) };
};
// Rounds in the state each operation needs. At most one round is active, so it is closed first.
const insertRound = async (columns) => {
  await closeActiveRound();
  const set = columns.map((c) => `${c}_at`);
  const { rows } = await query(
    `INSERT INTO review_round (week_start${set.map((c) => `, ${c}`).join('')}) VALUES ('2000-01-03'${set.map(() => ', now()').join('')}) RETURNING id`,
  );
  return { id: rows[0].id };
};
const activeRound = () => insertRound([]);
const readyToSend = () => insertRound(['upload_done', 'review_done', 'corrections_done']);
// Sent without changes, so step 5 can be approved at once (analyse L2)
const sentRound = () => insertRound(['upload_done', 'review_done', 'corrections_done', 'sent']);

// 003: a coming show handed to production with an approved freelancer not yet asked, so "Send mail" succeeds
const staffedShow = async () => {
  const { id: setupId, artistId, freelancerId } = await createMember();
  const { id } = await createShow({ setupId, startDate: '2031-01-01' });
  await query('INSERT INTO show_freelancer (show_id, freelancer_user_id, relation) VALUES ($1, $2, $3)', [id, freelancerId, 'Bassist']);
  const { rows } = await query('UPDATE show SET production_at = now(), staffing_approved_at = now() WHERE id = $1 RETURNING production_at', [id]);
  return { id, artistId, productionAt: rows[0].production_at };
};
const myAnswer = () => ({ showIds: [1], answer: 'accepted' });
// 003 FR-025: a show with a freelancer to swap for another
const swapTarget = async () => {
  const show = await staffedShow();
  const [{ freelancerId }] = (await query('SELECT freelancer_user_id AS "freelancerId" FROM show_freelancer WHERE show_id = $1', [show.id])).rows;
  return { ...show, freelancerId, newId: (await createFreelancer()).id };
};

const actors = {
  anonym: async () => undefined,
  freelancer: async () => sessionFor((await createFreelancer()).id),
  medarbejder: async () => sessionFor((await createEmployee()).id),
  koordinator: async () => sessionFor(coordinator.id),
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
    method: 'GET',
    path: '/api/freelancers/:id',
    target: createFreelancer,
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

// 002: internal employees may do everything but choose the coordinator (contracts/README.md)
const internal = (status) => ({ anonym: 401, freelancer: 403, medarbejder: status, administrator: status });
// FR-020: SystemOne is the coordinator's; any other employee is refused
const coordinatorOnly = (status) => ({ anonym: 401, freelancer: 403, medarbejder: 403, koordinator: status, administrator: status });
const reject = { reason: 'Forkert' };
const correction = { field: 'city', value: 'Andenby', checkup: false };
operations.push(
  { method: 'POST', path: '/api/show-imports/preview', type: 'text/csv', body: showFile, expect: internal(200) },
  {
    method: 'POST',
    path: '/api/show-imports/apply?token=:token',
    type: 'text/csv',
    target: plannedShowImport,
    body: (target) => target.file,
    expect: internal(200),
  },
  { method: 'GET', path: '/api/shows', expect: internal(200) },
  { method: 'GET', path: '/api/shows/:id', target: createShow, expect: internal(200) },
  { method: 'GET', path: '/api/freelancers/:id/shows', target: createFreelancer, expect: internal(200) },
  { method: 'POST', path: '/api/shows/:id/freelancers/sync', target: createShow, expect: internal(200) },
  { method: 'POST', path: '/api/shows/:id/freelancers', target: createShow, body: () => ({ freelancerId: 999999, relation: 'Afløser' }), expect: internal(400) },
  { method: 'DELETE', path: '/api/shows/:id/send-exclusion', target: createShow, expect: internal(404) },
  { method: 'DELETE', path: '/api/shows/:id/freelancers/999999', target: createShow, expect: internal(404) },
  { method: 'POST', path: '/api/artists/:artistId/freelancers/sync', target: createSetup, expect: internal(200) },
  {
    method: 'POST',
    path: '/api/show-changes/approve',
    target: createSetup,
    body: (target) => ({ stage: 'coordinator', artistId: target.artistId, showIds: [] }),
    expect: internal(200),
  },
  { method: 'POST', path: '/api/shows/:id/corrections', target: showInReview, body: () => correction, expect: internal(201) },
  { method: 'GET', path: '/api/corrections', expect: internal(200) },
  { method: 'POST', path: '/api/corrections/done', body: () => ({ ids: [999999] }), expect: coordinatorOnly(200) },
  { method: 'POST', path: '/api/corrections/:id/reject', target: openCorrection, body: () => reject, expect: coordinatorOnly(204) },
  { method: 'GET', path: '/api/missing-shows', expect: internal(200) },
  { method: 'POST', path: '/api/missing-shows', target: createSetup, body: missingShow, expect: coordinatorOnly(201) },
  { method: 'POST', path: '/api/missing-shows/:id/close', target: openMissingShow, expect: coordinatorOnly(204) },
  { method: 'POST', path: '/api/agent-checkups/send', target: readyToSend, expect: internal(200) },
  { method: 'GET', path: '/api/tasks', expect: internal(200) },
  { method: 'GET', path: '/api/rounds/current', expect: internal(200) },
  { method: 'POST', path: '/api/rounds/:id/steps/checkups/approve', target: sentRound, body: () => ({}), expect: internal(204) },
  // Manual here, so whoever gets past the check meets 409; what they do is in automation.test.js
  { method: 'POST', path: '/api/rounds/open', expect: coordinatorOnly(409) },
  { method: 'POST', path: '/api/rounds/:id/approve', target: activeRound, body: () => ({ changesVersion: null }), expect: coordinatorOnly(409) },
  { method: 'POST', path: '/api/systemone/sync', expect: coordinatorOnly(409) },
  // The signature is the access, so nobody gets in with a login
  { method: 'POST', path: '/api/systemone/webhook', body: () => ({}), expect: { anonym: 401, freelancer: 401, medarbejder: 401, administrator: 401 } },
  { method: 'POST', path: '/api/rounds/:id/skip', target: activeRound, expect: internal(204) },
  { method: 'GET', path: '/api/employee-options', expect: internal(200) },
  { method: 'PUT', path: '/api/artists/:artistId/agent', target: createSetup, body: () => ({ userId: null }), expect: internal(204) },
  { method: 'GET', path: '/api/settings', expect: internal(200) },
  { method: 'PUT', path: '/api/artists/:artistId/production', target: createSetup, body: () => ({ userId: null }), expect: internal(204) },
  { method: 'GET', path: '/api/artists/:artistId/staffing', target: createSetup, expect: internal(200) },
  { method: 'GET', path: '/api/staffing/shows', expect: internal(200) },
  {
    method: 'POST',
    path: '/api/artists/:artistId/staffing/approve',
    target: staffedShow,
    body: (show) => ({ shows: [{ id: show.id, productionAt: show.productionAt }] }),
    expect: internal(200),
  },
  { method: 'POST', path: '/api/artists/:artistId/staffing/send', target: staffedShow, body: () => ({}), expect: internal(200) },
  {
    method: 'POST',
    path: '/api/artists/:artistId/staffing/declines/seen',
    target: createSetup,
    body: () => ({ declines: [{ showId: 1, freelancerId: 1, answeredAt: '2030-01-01T00:00:00Z' }] }),
    expect: internal(200),
  },
  {
    method: 'PUT',
    path: '/api/shows/:id/freelancers/:freelancerId',
    target: swapTarget,
    body: (t) => ({ freelancerId: t.newId, relation: 'Bassist' }),
    expect: internal(200),
  },
  // 003 FR-021: a round sent without artists has none to send to production, so an employee gets past the check to 409
  { method: 'POST', path: '/api/rounds/:id/artists/1/production', target: sentRound, body: () => ({}), expect: internal(409) },
  { method: 'POST', path: '/api/rounds/:id/steps/production/approve', target: sentRound, body: () => ({}), expect: internal(409) },
  { method: 'POST', path: '/api/shows/:id/freelancers/:freelancerId/accept', target: swapTarget, expect: internal(204) },
  // 003 FR-028: the token is the access, so nobody gets past an unknown one, logged in or not
  {
    method: 'GET',
    path: `/api/answer-links/${'x'.repeat(43)}`,
    expect: { anonym: 404, freelancer: 404, medarbejder: 404, administrator: 404 },
  },
  // 003 FR-016: a freelancer's own; another's show is refused like an unknown one
  { method: 'GET', path: '/api/my/shows', expect: { anonym: 401, freelancer: 200, medarbejder: 403, administrator: 403 } },
  { method: 'POST', path: '/api/my/answers', body: myAnswer, expect: { anonym: 401, freelancer: 404, medarbejder: 403, administrator: 403 } },
  {
    method: 'PUT',
    path: '/api/settings',
    body: () => ({ responsibleCoordinatorUserId: coordinator.id }),
    expect: { anonym: 401, freelancer: 403, medarbejder: 403, administrator: 204 },
  },
);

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
