import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { list as listCorrections } from '../src/shows/corrections.service.js';
import { listTasks } from '../src/tasks/tasks.service.js';
import { api, approveAllArtists, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import {
  ADMINS,
  artistId,
  events,
  FRIDAY,
  importAt,
  MONDAY,
  NEXT_MONDAY,
  roundApi,
  roundsAt,
  rows,
  showId,
  step,
  TUESDAY,
} from './roundHelpers.js';

// Opening, closing and tasks of the week's round; the steps themselves are in roundSteps.test.js
let app;
let csv;
let employee;
let coordinator;
let as;
let call;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  coordinator = await createEmployee();
  call = api(app.baseUrl, await sessionFor(employee.id));
  as = roundApi(call);
  await setCoordinator(coordinator.id);
});

const keys = (round) => round.steps.map((s) => [s.key, s.status]);
const assignee = () => ({ kind: 'user', id: coordinator.id, name: coordinator.name });

async function sendRound() {
  await approveAllArtists(call);
  const { active } = await roundsAt(MONDAY);
  assert.equal((await as.approveStep(active.id, 'review')).status, 204);
  assert.equal((await as.approveStep(active.id, 'corrections')).status, 204);
  assert.equal((await as.send()).status, 200);
  return active.id;
}

test('runden åbner mandag kl. 07 dansk tid, ikke før, og en aktiv runde fortsætter med sin frist', async () => {
  assert.equal((await roundsAt(new Date('2020-01-06T05:59:59Z'))).active, null);
  const { active } = await roundsAt(MONDAY);
  assert.equal(active.weekStart, '2020-01-06');
  assert.equal(active.openedAt, MONDAY.toISOString());
  assert.deepEqual(active.assignee, assignee());
  assert.equal(typeof active.next, 'string');
  assert.deepEqual(keys(active), [
    ['upload', 'active'],
    ['review', 'locked'],
    ['corrections', 'locked'],
    ['send', 'locked'],
    ['checkups', 'locked'],
    ['agentCorrections', 'locked'],
    ['production', 'locked'],
  ]);
  for (const key of ['upload', 'review', 'corrections', 'send']) {
    assert.deepEqual([step(active, key).dueAt, step(active, key).overdue], ['2020-01-07T15:00:00.000Z', false]);
  }

  const later = await roundsAt(NEXT_MONDAY);
  assert.equal(later.active.id, active.id);
  assert.equal(step(later.active, 'upload').overdue, true);
  assert.equal((await rows('SELECT count(*)::int AS n FROM review_round'))[0].n, 1);

  // Summer time: 07:00 local is 05:00Z, and every deadline is 16:00 local
  await query('DELETE FROM review_round');
  assert.equal((await roundsAt(new Date('2020-06-01T04:59:59Z'))).active, null);
  assert.equal(step((await roundsAt(new Date('2020-06-01T05:00:00Z'))).active, 'upload').dueAt, '2020-06-02T14:00:00.000Z');
});

test('en import åbner en runde og godkender trin 1, og fristen er aldrig overskredet fra start', async () => {
  await importAt(csv, employee.id, TUESDAY);
  const { active } = await roundsAt(TUESDAY);
  assert.equal(active.weekStart, '2020-01-06');
  assert.deepEqual(step(active, 'upload').approvedBy, { id: employee.id, name: employee.name });
  assert.deepEqual(keys(active).slice(0, 2), [['upload', 'done'], ['review', 'active']]);
  // Opened after Tuesday 07, so the deadline is one workday later instead of Tuesday 16:00
  assert.deepEqual([step(active, 'review').dueAt, step(active, 'review').overdue], ['2020-01-08T15:00:00.000Z', false]);
  assert.deepEqual(
    active.artists.map(({ name, state, counts, agent, checkupDueAt }) => ({ name, state, counts, agent, checkupDueAt })),
    [
      { name: 'Anden Artist', state: 'pending', counts: { new: 3, changed: 0, missing: 0, returned: 0, corrections: 0 }, agent: null, checkupDueAt: null },
      { name: 'Testartist', state: 'pending', counts: { new: 8, changed: 0, missing: 0, returned: 0, corrections: 0 }, agent: null, checkupDueAt: null },
    ],
  );

  // A Friday round is due Monday 16:00
  await as.skip(active.id);
  await importAt(csv, employee.id, FRIDAY);
  assert.equal(step((await roundsAt(FRIDAY)).active, 'review').dueAt, '2020-01-13T15:00:00.000Z');
});

test('0 ændringer lukker runden som ajourført, også med åbne tjek-ups og agentrettelser fra en tidligere runde (C1)', async () => {
  await importAt(csv, employee.id, MONDAY);
  await sendRound();
  assert.equal((await as.correct(await showId('Kornhuset'), 'time_text', '22.00', true)).status, 201);

  assert.equal((await importAt(csv, employee.id, TUESDAY)).upToDate, true);
  const { active, followUp, latest } = await roundsAt(TUESDAY);
  assert.equal(active, null);
  assert.equal(followUp.length, 1);
  assert.equal(latest.outcome, 'up_to_date');
  assert.equal(step(latest, 'upload').status, 'done');
});

test('0 ændringer lukker ikke med godkendte, ikke sendte ændringer, en åben koordinatorrettelse eller efter trin 2 (C1)', async () => {
  await importAt(csv, employee.id, MONDAY);
  await approveAllArtists(call);
  await as.skip((await roundsAt(MONDAY)).active.id);
  await importAt(csv, employee.id, MONDAY);
  const { active } = await roundsAt(MONDAY);
  assert.ok(active);

  const { body: correction } = await as.correct(await showId('Strandhallen'), 'city', 'Nørresundby');
  await query('UPDATE show_change SET sent_to_agent_at = now(), agent_approved_at = now()');
  await importAt(csv, employee.id, MONDAY, { mode: 'restart' });
  assert.equal((await roundsAt(MONDAY)).active.id, active.id);

  // After step 2 only an update can import, and it keeps the review
  await call(`/api/corrections/${correction.id}/reject`, { method: 'POST', body: { reason: 'Forkert' } });
  assert.equal((await as.approveStep(active.id, 'review')).status, 204);
  const asCoordinator = api(app.baseUrl, await sessionFor(coordinator.id));
  const report = { artistId: await artistId('Testartist'), startDate: '2030-09-01' };
  assert.equal((await asCoordinator('/api/missing-shows', { method: 'POST', body: report })).status, 201);
  await importAt(csv, employee.id, MONDAY, { mode: 'update' });
  const { active: after } = await roundsAt(MONDAY);
  assert.deepEqual([after.id, step(after, 'review').status], [active.id, 'done']);
});

test('"Spring over" er kun mulig før trin 4, og afventende ændringer bliver til næste runde', async () => {
  await importAt(csv, employee.id, MONDAY);
  const { active } = await roundsAt(MONDAY);
  assert.equal((await as.skip(active.id)).status, 204);
  assert.equal((await as.skip(active.id)).status, 404);
  assert.equal((await roundsAt(MONDAY)).latest.outcome, 'skipped');
  assert.equal(await events('round_skipped', employee.id), 1);
  assert.equal((await rows('SELECT count(*)::int AS n FROM show_change WHERE coordinator_approved_at IS NULL'))[0].n, 11);
  // The week's round was skipped, so Monday's timer does not open another
  assert.equal((await roundsAt(new Date('2020-01-06T09:00:00Z'))).active, null);

  await importAt(csv, employee.id, TUESDAY);
  const sent = await sendRound();
  const res = await as.skip(sent);
  assert.equal(res.status, 409);
  assert.equal((await roundsAt(TUESDAY)).followUp[0].id, sent);
});

test('uden koordinator åbner runden med administratorerne som ansvarlige, og trin 4 har en blocker (M8)', async () => {
  await setCoordinator(null);
  await importAt(csv, employee.id, MONDAY);
  await approveAllArtists(call);
  const { active } = await roundsAt(MONDAY);
  await as.approveStep(active.id, 'review');
  await as.approveStep(active.id, 'corrections');

  const { active: round } = await roundsAt(MONDAY);
  assert.deepEqual(round.assignee, ADMINS);
  assert.deepEqual([step(round, 'send').canApprove, step(round, 'send').blockers], [false, ['Vælg ansvarlig koordinator']]);
  const res = await as.send();
  assert.equal(res.status, 409);
  assert.deepEqual(res.body.error.blockers, ['Vælg ansvarlig koordinator']);
  assert.equal(step((await roundsAt(MONDAY)).active, 'send').status, 'active');
});

test('opgaver: én per åben runde, og "Ret i SystemOne" kun for rettelser, som ingen runde viser (C3)', async () => {
  const user = { id: coordinator.id, role: 'employee' };
  const tasksAt = async (now) => (await listTasks(user, now)).map(({ type, round }) => [type, round]);
  await importAt(csv, employee.id, MONDAY);
  const { active } = await roundsAt(MONDAY);
  await as.correct(await showId('Strandhallen'), 'city', 'Nørresundby');

  const [task] = await listTasks(user, MONDAY);
  assert.deepEqual(task, {
    type: 'round',
    round: { id: active.id, activeStep: { key: 'review', label: 'Gennemgå ændringer', number: 2, of: 7 }, followUp: false },
    assignee: assignee(),
    dueAt: '2020-01-07T15:00:00.000Z',
    overdue: false,
    mine: true,
    overdueCheckups: [],
    counts: {},
  });
  assert.deepEqual(await tasksAt(MONDAY), [['round', task.round]]);
  // "Ret i SystemOne" lists what its task counts, so the page never shows a correction the round shows
  assert.equal((await listCorrections(true, MONDAY)).length, 0);

  await approveAllArtists(call);
  await as.approveStep(active.id, 'review');
  await as.approveStep(active.id, 'corrections', { confirm: true });
  // After step 3 the coordinator's correction is no round's to show
  assert.deepEqual((await tasksAt(MONDAY)).map(([type]) => type), ['round', 'corrections']);
  assert.deepEqual((await listCorrections(true, MONDAY)).map((c) => c.correctedValue), ['Nørresundby']);

  await as.send();
  assert.deepEqual(await tasksAt(MONDAY), [
    ['round', { id: active.id, activeStep: { key: 'checkups', label: 'Agenternes tjek-up', number: 5, of: 7 }, followUp: true }],
    ['corrections', undefined],
    ['checkup', undefined],
    ['checkup', undefined],
  ]);
});
