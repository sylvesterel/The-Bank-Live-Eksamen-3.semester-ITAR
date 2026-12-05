import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { api, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { artistId, events, roundApi, rows, showId, step } from './roundHelpers.js';

// A show taken out of the round at import is imported as always, but its changes stay out of the round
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

async function apply(query) {
  const { body: plan } = await call('/api/show-imports/preview', { method: 'POST', body: csv, type: 'text/csv' });
  return call(`/api/show-imports/apply?token=${plan.token}${query}`, { method: 'POST', body: csv, type: 'text/csv' });
}
const active = async () => (await call('/api/rounds/current')).body.active;
const sent = (venue) => rows('SELECT sent_to_agent_at IS NOT NULL AS sent FROM show_change c JOIN show s ON s.id = c.show_id WHERE s.venue = $1', [venue]);

test('et show taget ud af runden gør ikke artisten afventende og sendes ikke til agenten', async () => {
  // Row 3 is Kornhuset, one of Testartist's eight new shows
  assert.equal((await apply('&excludeRows=3&excludeShows=999999')).status, 400);
  assert.equal((await apply('&excludeRows=99')).status, 400);
  assert.equal((await apply('&excludeRows=3')).status, 200);
  const kornhuset = await showId('Kornhuset');
  const { body: show } = await call(`/api/shows/${kornhuset}`);
  assert.deepEqual([Boolean(show.sendExcludedAt), show.sendExcludedBy?.id], [true, employee.id]);

  const round = await active();
  const testartist = round.artists.find((a) => a.name === 'Testartist');
  assert.equal(testartist.counts.new, 7);
  // Approved as the review does it, without the show taken out; the artist is then not pending
  const others = await rows('SELECT id FROM show WHERE venue <> $1', ['Kornhuset']);
  for (const id of [testartist.artistId, await artistId('Anden Artist')]) {
    await call('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', artistId: id, showIds: others.map((s) => s.id) } });
  }
  const reviewed = await active();
  assert.deepEqual([step(reviewed, 'review').canApprove, reviewed.artists.every((a) => a.state === 'approved')], [true, true]);
  await as.approveStep(round.id, 'review');
  await as.approveStep(round.id, 'corrections');
  assert.equal((await as.send()).status, 200);
  assert.deepEqual(await sent('Kornhuset'), [{ sent: false }]);
  assert.deepEqual(await sent('Engsalen'), [{ sent: true }]);

  assert.equal((await call(`/api/shows/${kornhuset}/send-exclusion`, { method: 'DELETE' })).status, 204);
  assert.equal((await call(`/api/shows/${kornhuset}/send-exclusion`, { method: 'DELETE' })).status, 404);
  assert.equal((await call(`/api/shows/${kornhuset}`)).body.sendExcludedAt, null);
  assert.equal(await events('show_send_included', employee.id), 1);
});
