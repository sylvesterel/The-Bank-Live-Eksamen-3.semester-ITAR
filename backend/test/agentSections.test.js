import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import {
  api,
  approveAllArtists,
  clearMail,
  createEmployee,
  latestMail,
  resetDb,
  sessionFor,
  setAgent,
  setCoordinator,
  startTestApp,
} from './helpers.js';

// 005: "Send til agenter" one agent at a time, and the coordinator taking over a check-up

let app;
let csv;
let agent;
let coordinator;
let asCoordinator;
let asEmployee;
let testartist;
let anden;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  agent = await createEmployee();
  coordinator = await createEmployee();
  const employee = await createEmployee();
  asCoordinator = api(app.baseUrl, await sessionFor(coordinator.id));
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  await importFile(csv);
  const artistId = async (name) => (await query('SELECT id FROM artist WHERE name = $1', [name])).rows[0].id;
  testartist = await artistId('Testartist');
  anden = await artistId('Anden Artist');
  await setCoordinator(coordinator.id);
  await setAgent(testartist, agent.id);
  await approveAllArtists(asCoordinator);
  const { active } = (await asCoordinator('/api/rounds/current')).body;
  await asCoordinator(`/api/rounds/${active.id}/steps/review/approve`, { method: 'POST', body: {} });
  await asCoordinator(`/api/rounds/${active.id}/steps/corrections/approve`, { method: 'POST', body: { confirm: true } });
  await clearMail();
});

async function importFile(body) {
  const { body: plan } = await asCoordinator('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' });
  const res = await asCoordinator(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
}

const send = (body) => asCoordinator('/api/agent-checkups/send', { method: 'POST', body });
const takeOver = (call, artistId) => call(`/api/agent-checkups/${artistId}/take-over`, { method: 'POST' });
// Once step 4 is approved, the round is a follow-up round; the test has one round open at a time
const round = async () => {
  const { active, followUp } = (await asCoordinator('/api/rounds/current')).body;
  return active ?? followUp[0];
};
const sendStep = async () => (await round()).steps.find((s) => s.key === 'send').status;
const checkup = async (artistId) => (await asCoordinator('/api/tasks')).body.find((t) => t.type === 'checkup' && t.artist.id === artistId);

test('én sektion ad gangen: kun agentens artister sendes, og den sidste sektion godkender trin 4', async () => {
  assert.deepEqual((await round()).artists.map((a) => [a.artistId, a.ready]), [[anden, true], [testartist, true]]);

  const first = await send({ agentId: agent.id });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.deepEqual(first.body.artists.map((a) => a.artistId), [testartist]);
  assert.equal((await latestMail()).To[0].Address, agent.email);
  assert.equal(await sendStep(), 'active');
  assert.deepEqual((await round()).artists.map((a) => [a.artistId, a.ready, a.state]), [[anden, true, 'approved'], [testartist, false, 'sent']]);

  // The same section again has nothing ready and sends nothing
  assert.equal((await send({ agentId: agent.id })).status, 409);

  assert.deepEqual((await send({ agentId: null })).body.artists, [{ artistId: anden, assigneeUserId: null, missingAgent: true }]);
  assert.equal(await sendStep(), 'done');
});

test('den ansvarlige koordinator overtager en tjek-up: opgaven skifter, agentskifte mailer ikke, og næste afsendelse går til agenten', async () => {
  await send({});
  // Only an open check-up, and only the coordinator or an administrator
  assert.equal((await takeOver(asEmployee, testartist)).status, 403);
  assert.equal((await takeOver(asCoordinator, 999999)).status, 409);

  assert.equal((await takeOver(asCoordinator, testartist)).status, 204);
  const task = await checkup(testartist);
  assert.deepEqual([task.assignee, task.missingAgent, task.mine], [{ kind: 'user', id: coordinator.id, name: coordinator.name }, false, true]);
  assert.deepEqual((await round()).artists.find((a) => a.artistId === testartist).checkupBy, { id: coordinator.id, name: coordinator.name });

  // Without an agent, taking over ends "Vælg agent"
  assert.equal((await takeOver(asCoordinator, anden)).status, 204);
  assert.equal((await checkup(anden)).missingAgent, false);

  await clearMail();
  const other = await createEmployee();
  await asCoordinator(`/api/artists/${testartist}/agent`, { method: 'PUT', body: { userId: other.id } });
  assert.equal(await latestMail(), null);

  // Skipped, the round's unchecked changes go back unsent, and the next send goes to the agent (005 FR-008)
  const skipped = await round();
  assert.equal((await asCoordinator(`/api/rounds/${skipped.id}/skip`, { method: 'POST', body: {} })).status, 204);
  await importFile(csv.replace(';Herning;', ';Ikast;'));
  await approveAllArtists(asCoordinator);
  const { id } = await round();
  await asCoordinator(`/api/rounds/${id}/steps/review/approve`, { method: 'POST', body: {} });
  await asCoordinator(`/api/rounds/${id}/steps/corrections/approve`, { method: 'POST', body: { confirm: true } });
  assert.equal((await send({})).status, 200);
  assert.deepEqual((await checkup(testartist)).assignee, { kind: 'user', id: other.id, name: other.name });
});
