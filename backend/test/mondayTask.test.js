import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { getPool, query } from '../src/db/pool.js';
import { ensureMondayTask } from '../src/tasks/mondayTask.js';
import { listTasks } from '../src/tasks/tasks.service.js';
import { api, createEmployee, createFreelancer, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';

// Monday 6 January 2020; Copenhagen is UTC+1 in winter, so 07:00 local is 06:00Z
const MONDAY = new Date('2020-01-06T06:00:00Z');
const NEXT_MONDAY = new Date('2020-01-13T06:00:00Z');

let app;
let csv;
let employee;
let coordinator;
let asEmployee;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  coordinator = await createEmployee();
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  await setCoordinator(coordinator.id);
});

async function importFile(body) {
  const { body: plan } = await asEmployee('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' });
  const res = await asEmployee(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body;
}

const rows = async (sql, params) => (await query(sql, params)).rows;
const tasksAt = (now, user = { id: coordinator.id, role: 'employee' }) => listTasks(getPool(), user, now);
const mondayAt = async (now) => (await tasksAt(now)).filter((t) => t.type === 'monday');
const outcomes = () => rows('SELECT week_start::text AS week, outcome FROM monday_task ORDER BY week_start');
const approveAll = () => asEmployee('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator' } });
const send = () => asEmployee('/api/agent-checkups/send', { method: 'POST' });

test('mandagsopgaven oprettes mandag kl. 07 dansk tid, og en åben opgave fortsætter med sin frist', async () => {
  assert.deepEqual(await mondayAt(new Date('2020-01-06T05:59:59Z')), []);
  const task = {
    type: 'monday',
    assignee: { kind: 'user', id: coordinator.id, name: coordinator.name },
    dueAt: '2020-01-07T15:00:00.000Z',
    overdue: false,
    mine: true,
    steps: { upload: false, review: false, corrections: false, send: false },
    overdueCheckups: [],
    counts: {},
  };
  assert.deepEqual(await mondayAt(MONDAY), [task]);
  await ensureMondayTask(getPool(), MONDAY);
  assert.deepEqual(await mondayAt(NEXT_MONDAY), [{ ...task, overdue: true }]);
  assert.deepEqual(await outcomes(), [{ week: '2020-01-06', outcome: null }]);

  // Summer time: 07:00 local is 05:00Z, and the deadline is Tuesday 16:00 local
  await query('DELETE FROM monday_task');
  assert.deepEqual(await mondayAt(new Date('2020-06-01T04:59:59Z')), []);
  assert.equal((await mondayAt(new Date('2020-06-01T05:00:00Z')))[0].dueAt, '2020-06-02T14:00:00.000Z');
});

test('uden ansvarlig koordinator oprettes ingen mandagsopgave', async () => {
  await setCoordinator(null);
  await ensureMondayTask(getPool(), MONDAY);
  assert.deepEqual(await mondayAt(MONDAY), []);
  assert.deepEqual(await outcomes(), []);
});

test('"Spring over" lukker opgaven, og de afventende ændringer bliver', async () => {
  await ensureMondayTask(getPool(), MONDAY);
  await importFile(csv);
  const open = await tasksAt(MONDAY);
  // The Monday task holds the review step, so the review task is hidden while it is open
  assert.deepEqual(open.map((t) => t.type), ['monday']);
  assert.deepEqual(open[0].steps, { upload: true, review: false, corrections: false, send: false });

  assert.equal((await asEmployee('/api/tasks/monday/skip', { method: 'POST' })).status, 204);
  assert.deepEqual(await rows('SELECT outcome, closed_by FROM monday_task'), [{ outcome: 'skipped', closed_by: employee.id }]);
  assert.equal((await asEmployee('/api/tasks/monday/skip', { method: 'POST' })).status, 404);

  const after = await tasksAt(MONDAY);
  assert.deepEqual(after.map((t) => [t.type, t.counts]), [['review', { changes: 11 }]]);
});

test('en import uden ændringer lukker opgaven som ajourført, kun når intet afventer', async () => {
  await ensureMondayTask(getPool(), MONDAY);
  await importFile(csv);
  assert.equal((await importFile(csv)).upToDate, true);
  assert.deepEqual(await outcomes(), [{ week: '2020-01-06', outcome: null }]);

  await query('UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now(), agent_approved_at = now()');
  const { body: correction } = await asEmployee(`/api/shows/${(await rows('SELECT id FROM show LIMIT 1'))[0].id}/corrections`, {
    method: 'POST',
    body: { field: 'city', value: 'Nørresundby', checkup: false },
  });
  await importFile(csv);
  assert.deepEqual(await outcomes(), [{ week: '2020-01-06', outcome: null }]);

  await asEmployee(`/api/corrections/${correction.id}/reject`, { method: 'POST', body: { reason: 'Forkert' } });
  await importFile(csv);
  assert.deepEqual(await outcomes(), [{ week: '2020-01-06', outcome: 'up_to_date' }]);
});

test('"Send til agenter" lukker opgaven som sendt, kun når en artist blev sendt', async () => {
  await ensureMondayTask(getPool(), MONDAY);
  await importFile(csv);
  assert.deepEqual((await send()).body, { artists: [] });
  assert.deepEqual(await outcomes(), [{ week: '2020-01-06', outcome: null }]);

  await approveAll();
  assert.equal((await send()).body.artists.length, 2);
  assert.deepEqual(await rows('SELECT outcome, closed_by FROM monday_task'), [{ outcome: 'sent', closed_by: employee.id }]);

  // A Friday send is due the Tuesday after, so the next Monday task shows it as overdue (FR-032)
  await query("UPDATE show_change SET sent_to_agent_at = '2020-01-03T10:00:00Z'");
  const [monday] = await mondayAt(NEXT_MONDAY);
  const { id: artistId } = (await rows("SELECT id FROM artist WHERE name = 'Anden Artist'"))[0];
  assert.deepEqual(monday.overdueCheckups[0], { artistId, artistName: 'Anden Artist', dueAt: '2020-01-07T10:00:00.000Z' });
});

test('kun administratorer vælger den ansvarlige koordinator, og kun en aktiv medarbejder', async () => {
  const admin = await createEmployee({ role: 'admin' });
  const asAdmin = api(app.baseUrl, await sessionFor(admin.id));
  const put = (as, responsibleCoordinatorUserId) => as('/api/settings', { method: 'PUT', body: { responsibleCoordinatorUserId } });
  const changed = async () =>
    (await rows(`SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id
                 WHERE t.key = 'settings_changed' AND e.actor_user_id = $1`, [admin.id]))[0].n;

  assert.equal((await put(asEmployee, employee.id)).status, 403);
  for (const id of [(await createEmployee({ active: false })).id, (await createFreelancer()).id, 999999]) {
    assert.equal((await put(asAdmin, id)).status, 400);
  }
  assert.equal(await changed(), 0);

  assert.equal((await put(asAdmin, employee.id)).status, 204);
  assert.deepEqual((await asEmployee('/api/settings')).body, { responsibleCoordinator: { id: employee.id, name: employee.name } });
  assert.equal((await put(asAdmin, null)).status, 204);
  assert.deepEqual((await asEmployee('/api/settings')).body, { responsibleCoordinator: null });
  assert.equal(await changed(), 2);
});
