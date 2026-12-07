import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { listTasks } from '../src/tasks/tasks.service.js';
import { api, approveAllArtists, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { artistId, events, importAt, MONDAY, NEXT_MONDAY, roundApi, roundsAt, rows, TUESDAY } from './roundHelpers.js';

// 004 US2 and US3: skipping a round at any step, and its history staying as it was at closing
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
});

async function send() {
  await approveAllArtists(call);
  await as.approveStep(roundId, 'review');
  await as.approveStep(roundId, 'corrections', { confirm: true });
  await as.send();
}

const release = (id) => call(`/api/rounds/${roundId}/artists/${id}/release`, { method: 'POST' });
const states = (round) => round.artists.map((a) => [a.name, a.state]);
const byId = async (id) => (await call(`/api/rounds/${id}`)).body;
const checkups = async (now) => (await listTasks({ id: employee.id }, now)).filter((t) => t.type === 'checkup');
const carried = async (id) => (await rows('SELECT carried_at IS NOT NULL AS c FROM review_round WHERE id = $1', [id]))[0].c;

test('en sendt runde springes over: agentens opgave forsvinder, og resten venter på næste runde (US2)', async () => {
  await send();
  await as.approveAgent(testartist);
  assert.equal((await release(testartist)).status, 204);
  assert.equal((await checkups(MONDAY)).length, 1);

  assert.equal((await as.skip(roundId, { reason: 'x'.repeat(501) })).status, 400);
  assert.equal((await as.skip(roundId, { reason: 'Ferie' })).status, 204);
  assert.equal((await as.skip(roundId)).status, 404);
  assert.equal(await events('round_skipped', employee.id), 1);

  // Anden Artist's unchecked changes are approved and unsent at once; Testartist's checked ones wait in the old round
  assert.deepEqual(await checkups(MONDAY), []);
  assert.deepEqual(await rows(
    `SELECT st.artist_id AS id, c.round_id, c.coordinator_approved_at IS NOT NULL AS approved, count(*)::int AS n
     FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id
     GROUP BY 1, 2, 3 ORDER BY 1`,
  ), [{ id: anden, round_id: null, approved: true, n: 3 }, { id: testartist, round_id: roundId, approved: true, n: 8 }].sort((a, b) => a.id - b.id));
  assert.equal(await carried(roundId), false);

  const skipped = await byId(roundId);
  assert.deepEqual([skipped.outcome, skipped.note, skipped.closedBy.id], ['skipped', 'Ferie', employee.id]);
  assert.deepEqual(states(skipped), [['Anden Artist', 'sent'], ['Testartist', 'ready']]);

  // The next round takes what is left: Testartist ready for production, Anden Artist to send to the agent again
  const { active } = await roundsAt(NEXT_MONDAY);
  assert.deepEqual(states(active), [['Anden Artist', 'approved'], ['Testartist', 'ready']]);
  assert.equal(await carried(roundId), true);

  // FR-003: the skipped round still shows how it was at closing, after the move
  const later = await byId(roundId);
  assert.deepEqual(states(later), states(skipped));
  assert.deepEqual(later.history, skipped.history);
  const { timeline, totals, shows } = later.history;
  assert.deepEqual(timeline.map((e) => [e.kind, e.step ?? e.artist?.name ?? e.outcome ?? null]), [
    ['opened', null], ['step', 'upload'], ['step', 'review'], ['step', 'corrections'], ['step', 'send'],
    ['released', 'Testartist'], ['closed', 'skipped'],
  ]);
  assert.deepEqual([timeline.at(-1).note, timeline.at(-1).by.id, timeline[0].by.id], ['Ferie', employee.id, employee.id]);
  assert.deepEqual(totals, { artists: 2, changes: { new: 11, changed: 0, missing: 0, returned: 0 }, agentCorrections: 0, checkupsOverdue: 0 });
  assert.equal(shows.length, 11);
  assert.deepEqual(shows[0], {
    ...shows[0], cancelled: false, state: null, answers: { unsent: 0, awaiting: 0, accepted: 0, declined: 0, assumed: 0 },
  });

  // The history a page at a time, newest first, with the reason
  const { body: first } = await call('/api/rounds?limit=1');
  assert.deepEqual([first.total, first.items.map((r) => r.id)], [2, [active.id]]);
  const { body: second } = await call('/api/rounds?limit=1&offset=1');
  assert.deepEqual(second.items.map((r) => [r.id, r.outcome, r.note]), [[roundId, 'skipped', 'Ferie']]);
  assert.equal((await call('/api/rounds?limit=201')).status, 400);
});

test('en sendt runde springes over, mens næste runde er åben: resten flytter med det samme, og produktionen bliver (US2)', async () => {
  await send();
  await as.approveAgent(testartist);
  await release(testartist);
  assert.equal((await call(`/api/rounds/${roundId}/artists/${testartist}/production`, { method: 'POST', body: {} })).status, 204);
  await as.approveAgent(anden);
  await release(anden);
  // A change of Testartist's opens the next round
  await importAt(csv.replace(';21.30;', ';22.00;'), employee.id, TUESDAY);
  const { active } = await roundsAt(TUESDAY);

  assert.equal((await as.skip(roundId)).status, 204);
  const { active: after, followUp } = await roundsAt(TUESDAY);
  assert.deepEqual([after.id, followUp], [active.id, []]);
  assert.deepEqual(states(after), [['Anden Artist', 'ready'], ['Testartist', 'pending']]);
  assert.equal(await carried(roundId), true);
  // Testartist stays in staffing from the skipped round
  assert.deepEqual(await rows('SELECT round_id FROM round_artist WHERE artist_id = $1 AND production_at IS NOT NULL', [testartist]), [{ round_id: roundId }]);
  assert.equal((await rows("SELECT production_at IS NOT NULL AS p FROM show WHERE venue = 'Engsalen'"))[0].p, true);

  const skipped = await byId(roundId);
  assert.equal(skipped.note, null);
  assert.deepEqual(states(skipped), [['Anden Artist', 'ready'], ['Testartist', 'production']]);
  assert.deepEqual(new Set(skipped.history.shows.map((s) => s.state)), new Set(['approve', null]));
});
