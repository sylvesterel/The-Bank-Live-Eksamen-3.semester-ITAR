import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { listTasks } from '../src/tasks/tasks.service.js';
import { api, approveAllArtists, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { artistId, events, importAt, MONDAY, NEXT_MONDAY, roundApi, roundsAt, rows, showId, step } from './roundHelpers.js';

// 003 Session 2026-12-06 (3): step 7, artists one by one, and a round left open becoming unresolved
let app;
let csv;
let employee;
let call;
let as;
let roundId;
let testartist;
let anden;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  await setCoordinator((await createEmployee()).id);
  call = api(app.baseUrl, await sessionFor(employee.id));
  as = roundApi(call);
  await importAt(csv, employee.id, MONDAY);
  roundId = (await roundsAt(MONDAY)).active.id;
  testartist = await artistId('Testartist');
  anden = await artistId('Anden Artist');
  await approveAllArtists(call);
  await as.approveStep(roundId, 'review');
  await as.approveStep(roundId, 'corrections', { confirm: true });
  await as.send();
});

const roundAt = async (now, id = roundId) => {
  const { active, followUp, latest } = await roundsAt(now);
  return [active, ...followUp, latest].find((r) => r?.id === id);
};
const states = async (now = MONDAY, id = roundId) => (await roundAt(now, id)).artists.map((a) => [a.name, a.state]);
const release = (id, round = roundId) => call(`/api/rounds/${round}/artists/${id}/release`, { method: 'POST' });
const toProduction = (id, body = {}, round = roundId) => call(`/api/rounds/${round}/artists/${id}/production`, { method: 'POST', body });
const inProduction = async (venue) => (await rows('SELECT production_at IS NOT NULL AS p FROM show WHERE venue = $1', [venue]))[0].p;

test('en artist går alene videre, gennem "Ret i SystemOne" og til produktion', async () => {
  await as.correct(await showId('Kornhuset'), 'time_text', '22.00', true);
  await as.approveAgent(testartist);
  assert.deepEqual(await states(), [['Anden Artist', 'sent'], ['Testartist', 'checked']]);
  assert.match((await toProduction(testartist)).body.error.blockers.join(), /sendes videre først/);

  assert.equal((await release(testartist)).status, 204);
  assert.deepEqual(await states(), [['Anden Artist', 'sent'], ['Testartist', 'corrections']]);
  assert.equal(await inProduction('Engsalen'), false);

  // Open agent corrections need a confirmation, since they go on in "Ret i SystemOne"
  const unconfirmed = await toProduction(testartist);
  assert.equal(unconfirmed.status, 409);
  assert.match(unconfirmed.body.error.blockers.join(), /agentrettelser/);
  assert.equal((await toProduction(testartist, { confirm: true })).status, 204);
  const [artist] = (await roundAt(MONDAY)).artists.filter((a) => a.name === 'Testartist');
  assert.deepEqual([artist.state, artist.productionBy], ['production', { id: employee.id, name: employee.name }]);
  assert.equal(await inProduction('Engsalen'), true);
  assert.equal(await inProduction('Strandhallen'), false);
  assert.equal(await events('round_artist_to_production', employee.id), 1);
  assert.match((await toProduction(testartist)).body.error.blockers.join(), /allerede sendt til produktion/);
});

test('en artist uden agentrettelser er klar til produktion, og trin 7 sender resten og lukker runden', async () => {
  await as.approveAgent(testartist);
  await release(testartist);
  assert.deepEqual(await states(), [['Anden Artist', 'sent'], ['Testartist', 'ready']]);
  await toProduction(testartist);

  await as.approveAgent(anden);
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 204);
  assert.equal((await as.approveStep(roundId, 'agentCorrections')).status, 204);
  assert.equal(step(await roundAt(MONDAY), 'production').status, 'active');
  assert.equal((await as.approveStep(roundId, 'production')).status, 204);
  const done = await roundAt(MONDAY);
  assert.deepEqual([done.outcome, done.artists.map((a) => a.state)], ['done', ['production', 'production']]);
  assert.equal(await inProduction('Strandhallen'), true);
});

test('næste uges runde lukker en uafsluttet runde som "Ikke løst" og tager resten med (FR-023)', async () => {
  await as.correct(await showId('Kornhuset'), 'time_text', '22.00', true);
  await as.approveAgent(testartist);
  await release(testartist);
  // The simulated clock, since the real one would open this year's round and gather the 2020 one up at once
  const checkups = async (now) => (await listTasks({ id: employee.id }, now)).filter((t) => t.type === 'checkup').map((t) => t.artist.id);
  assert.deepEqual(await checkups(MONDAY), [anden]);

  const { active, followUp, latest } = await roundsAt(NEXT_MONDAY);
  assert.deepEqual([followUp, latest.id, latest.outcome, latest.closedBy], [[], roundId, 'unresolved', null]);
  assert.equal((await rows("SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id WHERE t.key = 'round_unresolved'"))[0].n, 1);

  // Sent on and its agent correction move along; the agent's unchecked changes are approved and unsent again
  assert.deepEqual(await states(NEXT_MONDAY, active.id), [['Anden Artist', 'approved'], ['Testartist', 'corrections']]);
  assert.deepEqual((await rows('SELECT DISTINCT round_id FROM correction WHERE resolution IS NULL')).map((r) => r.round_id), [active.id]);
  assert.deepEqual(await checkups(NEXT_MONDAY), []);

  // Testartist goes to production from the new round; Anden Artist goes to the agent with its next send
  assert.equal((await toProduction(testartist, { confirm: true }, active.id)).status, 204);
  assert.equal(await inProduction('Engsalen'), true);
  await importAt(csv, employee.id, NEXT_MONDAY);
  await as.approveStep(active.id, 'review');
  await as.approveStep(active.id, 'corrections', { confirm: true });
  assert.deepEqual((await as.send()).body.artists.map((a) => a.artistId), [anden]);
  assert.deepEqual(await states(NEXT_MONDAY, active.id), [['Anden Artist', 'sent'], ['Testartist', 'production']]);

  // Reading again moves nothing twice
  await roundsAt(NEXT_MONDAY);
  assert.equal((await roundAt(NEXT_MONDAY, roundId)).outcome, 'unresolved');
});

test('to uafsluttede runder med samme artist flettes ind i den nye runde (FR-023)', async () => {
  await as.approveAgent(testartist);
  assert.equal((await release(testartist)).status, 204);
  // An older sent round still open with the same artist sent on, as when a week's gathering never ran
  const [{ id: older }] = await rows(
    `INSERT INTO review_round (week_start, opened_at, upload_done_at, review_done_at, corrections_done_at, sent_at)
     VALUES ('2019-12-30', now(), now(), now(), now(), now()) RETURNING id`,
  );
  await rows('INSERT INTO round_artist (round_id, artist_id) VALUES ($1, $2)', [older, testartist]);

  const { active } = await roundsAt(NEXT_MONDAY);
  const outcomes = await rows('SELECT outcome FROM review_round WHERE id = ANY($1)', [[older, roundId]]);
  assert.deepEqual(outcomes.map((r) => r.outcome), ['unresolved', 'unresolved']);
  assert.deepEqual(await rows('SELECT round_id FROM round_artist WHERE artist_id = $1', [testartist]), [{ round_id: active.id }]);
});
