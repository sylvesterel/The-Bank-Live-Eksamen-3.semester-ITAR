import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { getConfig } from '../src/config/env.js';
import { query } from '../src/db/pool.js';
import {
  api,
  approveAllArtists,
  clearMail,
  createEmployee,
  createFreelancer,
  latestMail,
  resetDb,
  sessionFor,
  setAgent,
  setCoordinator,
  startTestApp,
} from './helpers.js';

let app;
let csv;
let employee;
let agent;
let coordinator;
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
  employee = await createEmployee();
  agent = await createEmployee();
  coordinator = await createEmployee();
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  await importFile(csv);
  const artistId = async (name) => (await rows('SELECT id FROM artist WHERE name = $1', [name]))[0].id;
  testartist = await artistId('Testartist');
  anden = await artistId('Anden Artist');
});

async function importFile(body) {
  const { body: plan } = await asEmployee('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' });
  const res = await asEmployee(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
}

const rows = async (sql, params) => (await query(sql, params)).rows;
const showId = async (venue) => (await rows('SELECT id FROM show WHERE venue = $1', [venue]))[0].id;
const approveAll = () => approveAllArtists(asEmployee);
const send = () => asEmployee('/api/agent-checkups/send', { method: 'POST' });
// Sending is step 4 of the active round; artists with open corrections wait for the next one (H2)
async function sendRound() {
  const { active } = (await asEmployee('/api/rounds/current')).body;
  await asEmployee(`/api/rounds/${active.id}/steps/review/approve`, { method: 'POST', body: {} });
  await asEmployee(`/api/rounds/${active.id}/steps/corrections/approve`, { method: 'POST', body: { confirm: true } });
  return send();
}
const putAgent = (artistId, userId) => asEmployee(`/api/artists/${artistId}/agent`, { method: 'PUT', body: { userId } });
const events = async (key) =>
  (await rows(`SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id
               WHERE t.key = $1 AND e.actor_user_id = $2`, [key, employee.id]))[0].n;
const sentPerArtist = () =>
  rows(`SELECT a.id, count(c.sent_to_agent_at)::int AS sent
        FROM show_change c JOIN show s ON s.id = c.show_id JOIN setup st ON st.id = s.setup_id JOIN artist a ON a.id = st.artist_id
        GROUP BY a.id ORDER BY a.name`);
const checkups = async () => (await asEmployee('/api/tasks')).body.filter((t) => t.type === 'checkup');
const link = (artistId) => `${getConfig().frontendOrigin}/opgaver/tjek-up/${artistId}`;

test('agenten er en aktiv medarbejder, og skiftet logges', async () => {
  const inactive = await createEmployee({ active: false });
  const { body: options } = await asEmployee('/api/employee-options');
  assert.deepEqual(
    options.filter((o) => [employee.id, agent.id, inactive.id].includes(o.id)).sort((a, b) => a.id - b.id),
    [employee, agent].map(({ id, name }) => ({ id, name })),
  );

  assert.equal((await putAgent(testartist, agent.id)).status, 204);
  assert.deepEqual((await asEmployee(`/api/artists/${testartist}`)).body.agent, { id: agent.id, name: agent.name, active: true });
  assert.equal(await events('artist_agent_changed'), 1);

  for (const userId of [inactive.id, (await createFreelancer()).id, 999999]) {
    assert.equal((await putAgent(testartist, userId)).status, 400);
  }
  assert.equal((await putAgent(testartist, 'x')).status, 400);
  assert.equal((await putAgent(999999, agent.id)).status, 404);
  assert.equal(await events('artist_agent_changed'), 1);

  // A deactivated agent is shown as such and counts as none
  await query('UPDATE app_user SET is_active = false WHERE id = $1', [agent.id]);
  assert.equal((await asEmployee(`/api/artists/${testartist}`)).body.agent.active, false);
  assert.equal((await putAgent(testartist, null)).status, 204);
  assert.equal((await asEmployee(`/api/artists/${testartist}`)).body.agent, null);
  assert.equal(await events('artist_agent_changed'), 2);
});

test('"Send til agenter" giver 409 uden ansvarlig koordinator og ændrer intet', async () => {
  await approveAll();
  await clearMail();
  const res = await send();
  assert.equal(res.status, 409);
  assert.deepEqual(await sentPerArtist(), [{ id: anden, sent: 0 }, { id: testartist, sent: 0 }]);
  assert.equal(await events('agents_notified'), 0);
  assert.equal(await latestMail(), null);
});

test('"Send til agenter" sender kun klare artister og mailer kun en aktiv agent', async () => {
  await setCoordinator(coordinator.id);
  await setAgent(testartist, agent.id);
  await approveAll();
  // An open coordinator correction holds Anden Artist back
  const { body: correction } = await asEmployee(`/api/shows/${await showId('Strandhallen')}/corrections`, {
    method: 'POST',
    body: { field: 'city', value: 'Nørresundby', checkup: false },
  });
  await clearMail();

  assert.deepEqual((await sendRound()).body, { artists: [{ artistId: testartist, assigneeUserId: agent.id, missingAgent: false }] });
  assert.deepEqual(await sentPerArtist(), [{ id: anden, sent: 0 }, { id: testartist, sent: 8 }]);
  assert.equal(await events('agents_notified'), 1);
  const mail = await latestMail();
  assert.equal(mail.To[0].Address, agent.email);
  assert.ok(mail.Text.includes(link(testartist)), mail.Text);

  // The round is sent, so there is nothing to send until the next one
  assert.equal((await send()).status, 409);
  assert.equal(await events('agents_notified'), 1);

  // SystemOne now has the corrected city, and the import opens the next round
  await asEmployee('/api/corrections/done', { method: 'POST', body: { ids: [correction.id] } });
  await importFile(csv.replace(';Aalborg;', ';Nørresundby;'));
  await clearMail();
  // Without an agent the changes are sent all the same, but nobody is mailed
  assert.deepEqual((await sendRound()).body, { artists: [{ artistId: anden, assigneeUserId: null, missingAgent: true }] });
  assert.deepEqual(await sentPerArtist(), [{ id: anden, sent: 3 }, { id: testartist, sent: 8 }]);
  assert.equal(await latestMail(), null);

  // The coordinator answers for choosing an agent
  assert.deepEqual(
    (await checkups()).map((t) => [t.artist, t.assignee, t.missingAgent]),
    [
      [{ id: anden, name: 'Anden Artist' }, { kind: 'user', id: coordinator.id, name: coordinator.name }, true],
      [{ id: testartist, name: 'Testartist' }, { kind: 'user', id: agent.id, name: agent.name }, false],
    ],
  );

  // The agent chosen afterwards gets the open check-up; choosing the same agent again mails nothing
  assert.equal((await putAgent(anden, agent.id)).status, 204);
  const late = await latestMail();
  assert.equal(late.To[0].Address, agent.email);
  assert.ok(late.Text.includes(link(anden)), late.Text);
  await clearMail();
  await putAgent(anden, agent.id);
  assert.equal(await latestMail(), null);
});

test('en ny afsendelse tilføjer til den åbne tjek-up og beholder fristen; en agentrettelse blokerer ikke', async () => {
  await setCoordinator(coordinator.id);
  await setAgent(testartist, agent.id);
  await approveAll();
  await sendRound();
  // A Friday, so the deadline skips the weekend
  await query("UPDATE show_change SET sent_to_agent_at = '2020-01-03T10:00:00Z'");
  const kornhuset = await showId('Kornhuset');
  await query('UPDATE show_change SET agent_approved_at = now() WHERE show_id <> $1', [kornhuset]);
  const agentCorrection = await asEmployee(`/api/shows/${kornhuset}/corrections`, {
    method: 'POST',
    body: { field: 'time_text', value: '22.00', checkup: true },
  });
  assert.equal(agentCorrection.status, 201);

  // New changes for both artists; Anden Artist waits for a correction, so only Testartist is sent
  await importFile(csv.replace(';Herning;', ';Ikast;').replace(';Aalborg;', ';Nørresundby;'));
  await approveAll();
  await asEmployee(`/api/shows/${await showId('Bryghusscenen')}/corrections`, {
    method: 'POST',
    body: { field: 'city', value: 'Kolding C', checkup: false },
  });
  assert.deepEqual((await sendRound()).body.artists.map((a) => a.artistId), [testartist]);

  const [task] = await checkups();
  assert.deepEqual(task, {
    type: 'checkup',
    artist: { id: testartist, name: 'Testartist' },
    missingAgent: false,
    assignee: { kind: 'user', id: agent.id, name: agent.name },
    dueAt: '2020-01-07T15:00:00.000Z',
    overdue: true,
    mine: false,
    counts: { changes: 2 },
  });
});

test('freelancere har ikke adgang', async () => {
  const asFreelancer = api(app.baseUrl, await sessionFor((await createFreelancer()).id));
  assert.equal((await asFreelancer('/api/agent-checkups/send', { method: 'POST' })).status, 403);
  assert.equal((await asFreelancer('/api/employee-options')).status, 403);
  assert.equal((await asFreelancer(`/api/artists/${testartist}/agent`, { method: 'PUT', body: { userId: null } })).status, 403);
});
