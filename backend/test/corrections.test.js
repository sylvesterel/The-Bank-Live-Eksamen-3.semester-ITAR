import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, closeActiveRound, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;
let csv;
let employee;
let asEmployee;
let admin;
let asAdmin;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
// Fully approved and the round skipped, so a later import gives changes of its own, and no round
// shows the coordinator's corrections (analyse C3)
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  // No coordinator is chosen here, so the administrators resolve corrections (FR-020)
  admin = await createEmployee({ role: 'admin' });
  asAdmin = api(app.baseUrl, await sessionFor(admin.id));
  await importFile(csv);
  await query('UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now(), agent_approved_at = now()');
  await query("UPDATE review_round SET outcome = 'skipped', closed_at = now()");
  // Kornhuset waits in the round's review, the coordinator's place to correct it
  await query("UPDATE show_change c SET coordinator_approved_at = NULL, sent_to_agent_at = NULL, agent_approved_at = NULL FROM show s WHERE s.id = c.show_id AND s.venue = 'Kornhuset'");
});

async function preview(body) {
  return (await asEmployee('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' })).body;
}

async function importFile(body) {
  await closeActiveRound();
  const plan = await preview(body);
  const res = await asEmployee(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.summary;
}

const rows = async (sql, params) => (await query(sql, params)).rows;
const showId = async (venue) => (await rows('SELECT id FROM show WHERE venue = $1', [venue]))[0].id;
const timeOf = async (id) => (await rows('SELECT time_text FROM show WHERE id = $1', [id]))[0].time_text;
const correctionRows = (id) => rows('SELECT * FROM correction WHERE show_id = $1 ORDER BY id', [id]);
const correct = (id, field, value, checkup = false) =>
  asEmployee(`/api/shows/${id}/corrections`, { method: 'POST', body: { field, value, checkup } });
const events = (key, actor = employee) =>
  rows(`SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id
        WHERE t.key = $1 AND e.actor_user_id = $2`, [key, actor.id]);
// The show is in an open check-up: its changes are sent and not approved by the agent
const sendToAgent = (id) =>
  query('UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now(), agent_approved_at = NULL WHERE show_id = $1', [id]);

test('et show uden for ugerunden kan ikke rettes, heller ikke fra Shows', async () => {
  const engsalen = await showId('Engsalen');
  const res = await correct(engsalen, 'time_text', '22.00');
  assert.equal(res.status, 409);
  assert.match(res.body.error.message, /ugerunden/);
  assert.deepEqual(await correctionRows(engsalen), []);
});

test('en koordinatorrettelse står på showet med det samme og giver opgaven "Ret i SystemOne"', async () => {
  const kornhuset = await showId('Kornhuset');
  const res = await correct(kornhuset, 'time_text', '22.00');
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const { id, createdAt, ...rest } = res.body;
  assert.ok(id && createdAt);
  assert.deepEqual(rest, {
    showId: kornhuset,
    field: 'time_text',
    label: 'Tidspunkt',
    systemoneValue: '21.30',
    correctedValue: '22.00',
    createdBy: { id: employee.id, name: employee.name },
    kind: 'coordinator',
    roundId: null,
    applied: true,
    resolution: null,
    rejectReason: null,
  });
  assert.equal(await timeOf(kornhuset), '22.00');
  assert.deepEqual(await events('correction_created'), [{ n: 1 }]);

  // Values are display text that the field's parser takes again
  const fee = await correct(kornhuset, 'fee', '45000');
  assert.deepEqual([fee.body.systemoneValue, fee.body.correctedValue], ['38.000', '45.000']);

  const { body: list } = await asEmployee('/api/corrections');
  const { id: artistId } = (await rows("SELECT id FROM artist WHERE name = 'Testartist'"))[0];
  assert.deepEqual(
    list.map((c) => [c.field, c.show, c.artist]),
    [
      ['time_text', { id: kornhuset, startDate: '2030-03-14', endDate: '2030-03-14', venue: 'Kornhuset' }, { id: artistId, name: 'Testartist' }],
      ['fee', { id: kornhuset, startDate: '2030-03-14', endDate: '2030-03-14', venue: 'Kornhuset' }, { id: artistId, name: 'Testartist' }],
    ],
  );

  // A Friday, so the deadline skips the weekend
  await query("UPDATE correction SET created_at = '2020-01-03T10:00:00Z' WHERE id = $1", [id]);
  assert.deepEqual((await asEmployee('/api/tasks')).body, [
    {
      type: 'corrections',
      assignee: { kind: 'role', role: 'admin', name: 'Administratorer' },
      dueAt: '2020-01-06T15:00:00.000Z',
      overdue: true,
      mine: false,
      counts: { corrections: 2 },
    },
  ]);
});

test('en ugyldig værdi giver 400 med feltets label', async () => {
  const kornhuset = await showId('Kornhuset');
  const cases = [
    ['start_date', 'abc', 'Startdato'],
    ['end_date', '', 'Slutdato'],
    ['setup', 'Ukendt Artist - Band', 'Artist'],
    // The value SystemOne already has is nothing to correct
    ['time_text', '21.30', 'Tidspunkt'],
  ];
  for (const [field, value, label] of cases) {
    const res = await correct(kornhuset, field, value);
    assert.equal(res.status, 400, `${field}: ${JSON.stringify(res.body)}`);
    assert.match(res.body.error.message, new RegExp(label));
  }
  assert.equal((await asEmployee(`/api/shows/${kornhuset}/corrections`, { method: 'POST', body: { field: 'venue', value: 'x' } })).status, 400);
  assert.equal((await correct(999999, 'venue', 'x')).status, 404);
  assert.deepEqual(await correctionRows(kornhuset), []);
});

test('en ny rettelse af samme felt erstatter den åbne og bevarer værdien fra SystemOne', async () => {
  const kornhuset = await showId('Kornhuset');
  await sendToAgent(kornhuset);
  // The agent's value stands on the show, but SystemOne still says 21.30
  assert.equal((await correct(kornhuset, 'time_text', '22.00', true)).status, 201);
  assert.equal(await timeOf(kornhuset), '22.00');
  const res = await correct(kornhuset, 'time_text', '23.00', true);
  assert.equal(res.status, 201);
  assert.deepEqual([res.body.systemoneValue, res.body.correctedValue, res.body.applied], ['21.30', '23.00', true]);
  const open = await correctionRows(kornhuset);
  assert.equal(open.length, 1);
  assert.equal(await timeOf(kornhuset), '23.00');
});

test('"Rettet i SystemOne" lukker rettelsen uden ændring, og en senere import fanger en anden værdi', async () => {
  const kornhuset = await showId('Kornhuset');
  const changesBefore = await rows('SELECT * FROM show_change ORDER BY id');
  const { body } = await correct(kornhuset, 'time_text', '22.00');
  const done = await asAdmin('/api/corrections/done', { method: 'POST', body: { ids: [body.id] } });
  assert.deepEqual(done.body, { done: 1 });
  assert.equal(await timeOf(kornhuset), '22.00');
  const [row] = await correctionRows(kornhuset);
  assert.equal(row.resolution, 'done');
  assert.equal(row.resolved_by, admin.id);
  assert.ok(row.applied_at);
  assert.deepEqual(await rows('SELECT * FROM show_change ORDER BY id'), changesBefore);
  assert.deepEqual(await events('correction_resolved', admin), [{ n: 1 }]);
  assert.deepEqual((await asEmployee('/api/tasks')).body, []);
  // Done once is done: a second click changes nothing
  assert.deepEqual((await asAdmin('/api/corrections/done', { method: 'POST', body: { ids: [body.id] } })).body, { done: 0 });

  assert.equal((await importFile(csv.replace(';21.30;', ';22.00;'))).changed, 0);
  assert.equal((await importFile(csv)).changed, 1);
});

test('en import med den rettede værdi lukker rettelsen, før den er udført', async () => {
  const kornhuset = await showId('Kornhuset');
  const file = csv.replace(';21.30;', ';22.00;');
  const before = await preview(file);
  await correct(kornhuset, 'time_text', '22.00');
  const after = await preview(file);
  // A preview made before the correction is stale
  assert.notEqual(after.token, before.token);
  assert.equal(after.summary.changed, 0);
  assert.equal((await importFile(file)).changed, 0);
  const [row] = await correctionRows(kornhuset);
  assert.equal(row.resolution, 'import');
  assert.equal(await timeOf(kornhuset), '22.00');
  assert.deepEqual((await asEmployee('/api/corrections')).body, []);
});

test('afvis kræver en begrundelse, og en afvist agentrettelse sætter showet tilbage', async () => {
  const kornhuset = await showId('Kornhuset');
  await sendToAgent(kornhuset);
  const { body } = await correct(kornhuset, 'time_text', '22.00', true);
  const reject = (reason) => asAdmin(`/api/corrections/${body.id}/reject`, { method: 'POST', body: reason === undefined ? {} : { reason } });
  assert.equal((await reject()).status, 400);
  assert.equal((await reject('')).status, 400);
  assert.equal((await reject('Agenten tog fejl')).status, 204);
  assert.equal((await reject('Igen')).status, 404);
  const [row] = await correctionRows(kornhuset);
  assert.deepEqual([row.resolution, row.reject_reason], ['rejected', 'Agenten tog fejl']);
  assert.equal(await timeOf(kornhuset), '21.30');
  assert.deepEqual(await events('correction_resolved', admin), [{ n: 1 }]);
});

test('en koordinatorrettelse overlever en import med SystemOnes gamle værdi, og afvist sættes showet tilbage uden tjek-up', async () => {
  const kornhuset = await showId('Kornhuset');
  const changesBefore = await rows('SELECT * FROM show_change ORDER BY id');
  const { body } = await correct(kornhuset, 'time_text', '22.00');
  assert.equal((await importFile(csv)).changed, 0);
  assert.equal(await timeOf(kornhuset), '22.00');
  assert.equal((await correctionRows(kornhuset))[0].resolution, null);

  assert.equal((await asAdmin(`/api/corrections/${body.id}/reject`, { method: 'POST', body: { reason: 'Forkert' } })).status, 204);
  assert.equal(await timeOf(kornhuset), '21.30');
  // Only an agent's correction goes back to the agent's check-up
  assert.deepEqual(await rows('SELECT * FROM show_change ORDER BY id'), changesBefore);
});

test('en agentrettelse kræver en åben tjek-up og overlever en import med SystemOnes gamle værdi', async () => {
  const kornhuset = await showId('Kornhuset');
  assert.equal((await correct(kornhuset, 'time_text', '22.00', true)).status, 409);
  assert.deepEqual(await correctionRows(kornhuset), []);

  await sendToAgent(kornhuset);
  const res = await correct(kornhuset, 'time_text', '22.00', true);
  assert.equal(res.status, 201);
  assert.equal(res.body.applied, true);
  assert.equal(await timeOf(kornhuset), '22.00');

  assert.equal((await importFile(csv)).changed, 0);
  assert.equal(await timeOf(kornhuset), '22.00');
  assert.equal((await correctionRows(kornhuset))[0].resolution, null);

  // A third value is SystemOne moving on: a normal change, and the correction waits for SystemOne again
  assert.equal((await importFile(csv.replace(';21.30;', ';21.45;'))).changed, 1);
  assert.equal(await timeOf(kornhuset), '21.45');
  const [row] = await correctionRows(kornhuset);
  assert.deepEqual([row.systemone_value, row.corrected_value, row.applied_at, row.resolution], ['21.45', '22.00', null, null]);
});

test('freelancere har ikke adgang', async () => {
  const asFreelancer = api(app.baseUrl, await sessionFor((await createFreelancer()).id));
  const kornhuset = await showId('Kornhuset');
  assert.equal((await asFreelancer(`/api/shows/${kornhuset}/corrections`, { method: 'POST', body: { field: 'venue', value: 'x', checkup: false } })).status, 403);
  assert.equal((await asFreelancer('/api/corrections')).status, 403);
  assert.equal((await asFreelancer('/api/corrections/done', { method: 'POST', body: { ids: [1] } })).status, 403);
  assert.equal((await asFreelancer('/api/corrections/1/reject', { method: 'POST', body: { reason: 'x' } })).status, 403);
});
