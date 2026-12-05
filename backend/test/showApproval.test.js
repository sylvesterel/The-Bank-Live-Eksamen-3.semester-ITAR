import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;
let csv;
let employee;
let asEmployee;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
// No coordinator is chosen, so no Monday task hides the review task, whatever the weekday (T022)
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  await importFile(csv);
});

async function importFile(body) {
  const { body: plan } = await asEmployee('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' });
  const res = await asEmployee(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
}

const approve = (body) => asEmployee('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', ...body } });
const rows = async (sql, params) => (await query(sql, params)).rows;
const showId = async (venue) => (await rows('SELECT id FROM show WHERE venue = $1', [venue]))[0].id;
const awaiting = async () => (await rows('SELECT count(*)::int AS n FROM show_change WHERE coordinator_approved_at IS NULL'))[0].n;
const approvals = () =>
  rows(`SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id
        WHERE t.key = 'show_changes_approved' AND e.actor_user_id = $1`, [employee.id]);

test('godkend ét show, én artist og alle registrerer hvem og hvornår', async () => {
  const engsalen = await showId('Engsalen');
  const one = await approve({ showIds: [engsalen] });
  assert.deepEqual(one.body, { approved: 1 });
  const [change] = await rows('SELECT * FROM show_change WHERE show_id = $1', [engsalen]);
  assert.equal(change.coordinator_approved_by, employee.id);
  assert.ok(change.coordinator_approved_at);
  assert.equal(change.sent_to_agent_at, null);
  assert.equal(await awaiting(), 10);
  assert.deepEqual(await approvals(), [{ n: 1 }]);

  const { id: artistId } = (await rows("SELECT id FROM artist WHERE name = 'Anden Artist'"))[0];
  assert.deepEqual((await approve({ artistId })).body, { approved: 3 });
  assert.deepEqual((await approve({})).body, { approved: 7 });
  assert.equal(await awaiting(), 0);
  assert.deepEqual(await approvals(), [{ n: 3 }]);

  const { body: show } = await asEmployee(`/api/shows/${engsalen}`);
  assert.equal(show.state, 'pending');
  assert.deepEqual(show.changes.map((c) => [c.kind, c.step]), [['new', 'ready']]);
});

test('at godkende noget, der ikke afventer koordinatoren, ændrer intet', async () => {
  const engsalen = await showId('Engsalen');
  await approve({ showIds: [engsalen] });
  const before = await rows('SELECT * FROM show_change ORDER BY id');
  assert.deepEqual((await approve({ showIds: [engsalen] })).body, { approved: 0 });
  assert.deepEqual((await approve({ showIds: [999999] })).body, { approved: 0 });
  assert.deepEqual(await rows('SELECT * FROM show_change ORDER BY id'), before);
  assert.deepEqual(await approvals(), [{ n: 1 }]);
});

test('en ny import, der ændrer et godkendt felt igen, afventer koordinatoren igen', async () => {
  await approve({});
  // Fully approved, so the next change of the field is a "changed" of its own
  await query('UPDATE show_change SET sent_to_agent_at = now(), agent_approved_at = now()');
  await importFile(csv.replace(';21.30;', ';22.00;'));
  await approve({});
  await importFile(csv.replace(';21.30;', ';23.00;'));

  const { body: show } = await asEmployee(`/api/shows/${await showId('Kornhuset')}`);
  assert.equal(show.state, 'pending');
  assert.deepEqual(show.badges, ['changed']);
  assert.deepEqual(
    show.changes.map(({ kind, field, label, oldValue, newValue, step }) => ({ kind, field, label, oldValue, newValue, step })),
    [{ kind: 'changed', field: 'time_text', label: 'Tidspunkt', oldValue: '21.30', newValue: '23.00', step: 'coordinator' }],
  );
});

test('opgaven "Godkend ændringer" har frist og ansvarlig, så længe noget afventer', async () => {
  // A Friday, so the deadline skips the weekend
  await query("UPDATE show_import SET imported_at = '2020-01-03T10:00:00Z'");
  const admin = await createEmployee({ role: 'admin' });
  const asAdmin = api(app.baseUrl, await sessionFor(admin.id));

  const { status, body: tasks } = await asEmployee('/api/tasks');
  assert.equal(status, 200);
  const review = {
    type: 'review',
    assignee: { kind: 'role', role: 'admin', name: 'Administratorer' },
    dueAt: '2020-01-06T10:00:00.000Z',
    overdue: true,
    mine: false,
    counts: { changes: 11 },
  };
  assert.deepEqual(tasks, [review]);
  assert.deepEqual((await asAdmin('/api/tasks')).body, [{ ...review, mine: true }]);

  await approve({});
  assert.deepEqual((await asEmployee('/api/tasks')).body, []);
});

test('freelancere har ikke adgang', async () => {
  const asFreelancer = api(app.baseUrl, await sessionFor((await createFreelancer()).id));
  assert.equal((await asFreelancer('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator' } })).status, 403);
  assert.equal((await asFreelancer('/api/tasks')).status, 403);
  assert.equal(await awaiting(), 11);
});
