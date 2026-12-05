import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import {
  api,
  approveAllArtists,
  clearMail,
  createEmployee,
  latestMail,
  resetDb,
  sessionFor,
  setCoordinator,
  startTestApp,
} from './helpers.js';
import { artistId, importAt, MONDAY, roundApi, roundsAt, rows, showId, step } from './roundHelpers.js';

// Agent corrections belong to the round of the show's sent changes (analyse C3, H3)
let app;
let csv;
let employee;
let as;
let call;
let roundId;
let kornhuset;
let coordinator;
let asCoordinator;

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
  coordinator = await createEmployee();
  await setCoordinator(coordinator.id);
  // Only the coordinator (or an administrator) marks corrections done or rejects them (FR-020)
  asCoordinator = api(app.baseUrl, await sessionFor(coordinator.id));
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

  await asCoordinator('/api/corrections/done', { method: 'POST', body: { ids: [agent.id] } });
  assert.equal((await as.approveStep(roundId, 'agentCorrections')).status, 204);
});

test('en afvist agentrettelse sender feltet tilbage til agentens tjek-up, og trin 6 venter på det (H3)', async () => {
  const { body: agent } = await as.correct(kornhuset, 'time_text', '22.00', true);
  await checkAll();
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 204);

  await asCoordinator(`/api/corrections/${agent.id}/reject`, { method: 'POST', body: { reason: 'Forkert tid' } });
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
  await asCoordinator(`/api/corrections/${agent.id}/reject`, { method: 'POST', body: { reason: 'Forkert tid' } });
  assert.deepEqual(await changesOf(kornhuset), [
    { kind: 'new', field_key: null, old_value: null, new_value: null, approved: true, sent: true, checked: false, round_id: roundId },
  ]);
});

const notified = () => rows('SELECT field_key, notified_at IS NOT NULL AS notified FROM correction ORDER BY id');

test('når agenten afslutter tjek-up\'en, får koordinatoren én mail med de nye agentrettelser (FR-026, M2)', async () => {
  await as.correct(kornhuset, 'time_text', '22.00', true);
  await as.correct(await showId('Engsalen'), 'venue', 'Engsalen Herning', true);
  await clearMail();

  // Anden Artist has no corrections, so its check-up sends nothing
  await as.approveAgent(await artistId('Anden Artist'));
  assert.equal(await latestMail(), null);

  await as.approveAgent(await artistId('Testartist'));
  const mail = await latestMail();
  assert.deepEqual(mail.To.map((t) => t.Address), [coordinator.email]);
  assert.match(mail.Subject, /Testartist/);
  assert.match(mail.Text, /Tidspunkt: 21\.30 → 22\.00/);
  assert.match(mail.Text, /Venue: Engsalen → Engsalen Herning/);
  assert.deepEqual(await notified(), [{ field_key: 'time_text', notified: true }, { field_key: 'venue', notified: true }]);

  // A rejected correction comes back to the agent; approving it again mails nothing already mailed
  const [{ id }] = await rows("SELECT id FROM correction WHERE field_key = 'venue'");
  await asCoordinator(`/api/corrections/${id}/reject`, { method: 'POST', body: { reason: 'Forkert' } });
  await clearMail();
  await as.approveAgent(await artistId('Testartist'));
  assert.equal(await latestMail(), null);
});

test('uden koordinator går mailen til alle aktive administratorer', async () => {
  await setCoordinator(null);
  const admins = [await createEmployee({ role: 'admin' }), await createEmployee({ role: 'admin' })];
  await createEmployee({ role: 'admin', active: false });
  await as.correct(kornhuset, 'time_text', '22.00', true);
  await clearMail();
  await as.approveAgent(await artistId('Testartist'));
  const mail = await latestMail();
  assert.deepEqual(mail.To.map((t) => t.Address).sort(), admins.map((a) => a.email).sort());
});

test('agenten kan rette efter sin godkendelse, indtil koordinatoren sender artisten videre; rettelsen mailes straks', async () => {
  const testartist = await artistId('Testartist');
  await as.approveAgent(testartist);
  const { body: show } = await call(`/api/shows/${kornhuset}`);
  assert.deepEqual([show.state, show.badges], ['approved', []]);
  assert.deepEqual(show.changes.map((c) => [c.step, c.agentApprovedBy]), [['checked', { id: employee.id, name: employee.name }]]);

  await clearMail();
  const late = await as.correct(kornhuset, 'time_text', '22.00', true);
  assert.deepEqual([late.status, late.body.roundId], [201, roundId]);
  const mail = await latestMail();
  assert.deepEqual(mail.To.map((t) => t.Address), [coordinator.email]);
  assert.match(mail.Text, /Tidspunkt: 21\.30 → 22\.00/);

  assert.equal((await call(`/api/rounds/${roundId}/artists/${testartist}/release`, { method: 'POST' })).status, 204);
  assert.equal((await as.correct(kornhuset, 'time_text', '23.00', true)).status, 409);
  assert.deepEqual((await call(`/api/shows/${kornhuset}`)).body.changes, []);
});
