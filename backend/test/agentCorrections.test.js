import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { api, approveAllArtists, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { artistId, importAt, MONDAY, roundApi, roundsAt, rows, showId, step } from './roundHelpers.js';

// Agent corrections belong to the round of the show's sent changes (analyse C3, H3)
let app;
let csv;
let employee;
let as;
let call;
let roundId;
let kornhuset;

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
  await setCoordinator((await createEmployee()).id);
  await importAt(csv, employee.id, MONDAY);
  roundId = (await roundsAt(MONDAY)).active.id;
  await approveAllArtists(call);
  await as.approveStep(roundId, 'review');
  await as.approveStep(roundId, 'corrections');
  await as.send();
  kornhuset = await showId('Kornhuset');
});

const round = async () => (await roundsAt(MONDAY)).followUp.find((r) => r.id === roundId);
const checkAll = async () => {
  await as.approveAgent(await artistId('Testartist'));
  await as.approveAgent(await artistId('Anden Artist'));
};
const changesOf = (id) =>
  rows(`SELECT kind, field_key, old_value, new_value, coordinator_approved_at IS NOT NULL AS approved,
               sent_to_agent_at IS NOT NULL AS sent, agent_approved_at IS NOT NULL AS checked, round_id
        FROM show_change WHERE show_id = $1 ORDER BY id`, [id]);

test('en agentrettelse har rundens id og holder trin 6, indtil den er rettet i SystemOne', async () => {
  const { body: agent } = await as.correct(kornhuset, 'time_text', '22.00', true);
  assert.deepEqual([agent.kind, agent.roundId], ['agent', roundId]);
  // Made after step 3, so no round holds it, and it is the coordinator's (analyse C3)
  const { body: coordinator } = await as.correct(await showId('Strandhallen'), 'city', 'Nørresundby');
  assert.deepEqual([coordinator.kind, coordinator.roundId], ['coordinator', null]);

  await checkAll();
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 204);
  const res = await as.approveStep(roundId, 'agentCorrections');
  assert.equal(res.status, 409);
  assert.match(res.body.error.blockers.join(), /agentrettelse/);
  assert.equal(step(await round(), 'agentCorrections').dueAt !== null, true);

  await call('/api/corrections/done', { method: 'POST', body: { ids: [agent.id] } });
  assert.equal((await as.approveStep(roundId, 'agentCorrections')).status, 204);
});

test('en afvist agentrettelse sender feltet tilbage til agentens tjek-up, og trin 6 venter på det (H3)', async () => {
  const { body: agent } = await as.correct(kornhuset, 'time_text', '22.00', true);
  await checkAll();
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 204);

  await call(`/api/corrections/${agent.id}/reject`, { method: 'POST', body: { reason: 'Forkert tid' } });
  assert.equal((await rows('SELECT time_text FROM show WHERE id = $1', [kornhuset]))[0].time_text, '21.30');
  const [, resent] = await changesOf(kornhuset);
  assert.deepEqual(resent, {
    kind: 'changed', field_key: 'time_text', old_value: '22.00', new_value: '21.30',
    approved: true, sent: true, checked: false, round_id: roundId,
  });

  // Step 5's condition no longer holds, so step 6 waits for the agent
  const res = await as.approveStep(roundId, 'agentCorrections');
  assert.equal(res.status, 409);
  assert.match(res.body.error.blockers.join(), /Testartist/);
  await as.approveAgent(await artistId('Testartist'));
  assert.equal((await as.approveStep(roundId, 'agentCorrections')).status, 204);
});

test('en afvist agentrettelse genbruger showets afventende ændring', async () => {
  const { body: agent } = await as.correct(kornhuset, 'time_text', '22.00', true);
  await call(`/api/corrections/${agent.id}/reject`, { method: 'POST', body: { reason: 'Forkert tid' } });
  assert.deepEqual(await changesOf(kornhuset), [
    { kind: 'new', field_key: null, old_value: null, new_value: null, approved: true, sent: true, checked: false, round_id: roundId },
  ]);
});
