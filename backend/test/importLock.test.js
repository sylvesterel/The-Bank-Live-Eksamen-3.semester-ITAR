import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { api, approveAllArtists, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { events, roundApi, rows, step } from './roundHelpers.js';

// A round that has its extract is locked for new uploads, except by starting it over
let app;
let csv;
let employee;
let call;
let as;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  call = api(app.baseUrl, await sessionFor(employee.id));
  as = roundApi(call);
  await setCoordinator(employee.id);
});

const preview = async (body) => (await call('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' })).body;
async function apply(body, query = '') {
  const { token } = await preview(body);
  return call(`/api/show-imports/apply?token=${token}${query}`, { method: 'POST', body, type: 'text/csv' });
}
const active = async () => (await call('/api/rounds/current')).body.active;
const awaitingCoordinator = async () =>
  (await rows('SELECT count(*)::int AS n FROM show_change WHERE coordinator_approved_at IS NULL'))[0].n;

test('en runde med sit udtræk afviser en ny upload, indtil den startes forfra', async () => {
  assert.equal((await preview(csv)).round.locked, false);
  assert.equal((await apply(csv)).status, 200);
  await approveAllArtists(call);
  const round = await active();
  assert.equal((await as.approveStep(round.id, 'review')).status, 204);
  const moved = csv.replace(';21.30;', ';22.00;');

  assert.equal((await preview(moved)).round.locked, true);
  const refused = await apply(moved);
  assert.equal(refused.status, 409);
  assert.match(refused.body.error.message, /Start runden forfra/);
  assert.equal((await apply(moved, '&mode=forfra')).status, 400);
  assert.equal(step(await active(), 'review').status, 'done');
  assert.equal(await awaitingCoordinator(), 0);

  assert.equal((await apply(moved, '&mode=restart')).status, 200);
  const restarted = await active();
  assert.equal(restarted.id, round.id);
  assert.deepEqual(restarted.steps.slice(0, 3).map((s) => s.status), ['done', 'active', 'locked']);
  // Everything not yet sent is reviewed again, not only the show that moved
  assert.equal(await awaitingCoordinator(), 11);
  assert.equal(await events('round_restarted', employee.id), 1);
});
