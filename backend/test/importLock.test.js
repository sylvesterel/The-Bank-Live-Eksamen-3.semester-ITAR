import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { api, approveAllArtists, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { artistId, events, roundApi, rows, step } from './roundHelpers.js';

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

test('et manglende show åbner for en opdatering af runden og lukkes af importen, der bringer showet', async () => {
  await apply(csv);
  await approveAllArtists(call);
  const round = await active();
  await as.approveStep(round.id, 'review');
  const testartist = await artistId('Testartist');
  const report = { artistId: testartist, startDate: '2030-09-01', city: 'Odense', note: 'Mangler i udtrækket' };

  const other = api(app.baseUrl, await sessionFor((await createEmployee()).id));
  assert.equal((await other('/api/missing-shows', { method: 'POST', body: report })).status, 403);
  assert.equal((await apply(csv, '&mode=update')).status, 409);
  assert.equal((await call('/api/missing-shows', { method: 'POST', body: report })).status, 201);
  const tasks = (await call('/api/tasks')).body.filter((t) => t.type === 'missingShows');
  assert.deepEqual(tasks.map((t) => [t.counts, t.assignee.id]), [[{ missingShows: 1 }, employee.id]]);

  const withShow = `${csv.trimEnd()}\r\nNyt Sted;Odense;01.09.2030;;20.00;;Testartist - Band;Fuldt band;;;Bekræftet;38000;;DKK;IE-\r\n`;
  assert.deepEqual((await preview(withShow)).round, { locked: true, missingShows: 1 });
  assert.equal((await apply(withShow, '&mode=update')).status, 200);

  // The round keeps its approvals but reviews the new show from step 2
  const updated = await active();
  assert.equal(updated.id, round.id);
  assert.deepEqual(updated.steps.slice(0, 3).map((s) => s.status), ['done', 'active', 'locked']);
  assert.equal(await awaitingCoordinator(), 1);
  assert.deepEqual((await call('/api/missing-shows')).body, []);
  assert.deepEqual(await rows('SELECT resolution, resolved_by FROM missing_show'), [{ resolution: 'import', resolved_by: employee.id }]);
  assert.equal((await apply(withShow, '&mode=update')).status, 409);

  const { body: again } = await call('/api/missing-shows', { method: 'POST', body: report });
  assert.equal((await call(`/api/missing-shows/${again.id}/close`, { method: 'POST' })).status, 204);
  assert.equal((await call(`/api/missing-shows/${again.id}/close`, { method: 'POST' })).status, 404);
});
