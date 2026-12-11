import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, closeActiveRound, createEmployee, createFreelancer, createShow, resetDb, sessionFor, startTestApp } from './helpers.js';

const CSV = 'text/csv';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url));

let app;
let employee;
let asEmployee;
let csv;

before(async () => {
  app = await startTestApp();
  csv = (await fixture('shows.csv')).toString('utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
});

const preview = (body, type = CSV) => asEmployee('/api/show-imports/preview', { method: 'POST', body, type });
const apply = async (body, token, matches) => {
  await closeActiveRound();
  return asEmployee(`/api/show-imports/apply?token=${token}${matches ? `&matches=${encodeURIComponent(matches)}` : ''}`, {
    method: 'POST',
    body,
    type: CSV,
  });
};

async function importFile(body, matches) {
  const { body: plan } = await preview(body);
  const res = await apply(body, plan.token, matches);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body;
}

// Replaces text in the fixture's lines, so each test states only what it changes
const edit = (...pairs) => pairs.reduce((text, [from, to]) => text.replace(from, to), csv);
const without = (needle) =>
  csv
    .split('\r\n')
    .filter((line) => !line.includes(needle))
    .join('\r\n');

const rows = async (sql, params) => (await query(sql, params)).rows;
const count = async (table) => (await rows(`SELECT count(*)::int AS n FROM ${table}`))[0].n;
const showId = async (venue) => (await rows('SELECT id FROM show WHERE venue = $1', [venue]))[0].id;
const pending = () =>
  rows(
    `SELECT s.venue, c.kind, c.field_key AS field, c.old_value AS "oldValue", c.new_value AS "newValue"
     FROM show_change c JOIN show s ON s.id = c.show_id
     WHERE c.agent_approved_at IS NULL ORDER BY s.venue, c.kind, c.field_key`,
  );
const approveAll = () =>
  query(`UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now(), agent_approved_at = now()
         WHERE agent_approved_at IS NULL`);
const zero = { new: 0, changed: 0, missing: 0, returned: 0, possible: 0, newSetups: 0 };

test('preview af .csv og .xlsx giver samme plan og ændrer intet', async () => {
  const fromCsv = await preview(csv);
  assert.equal(fromCsv.status, 200);
  assert.deepEqual(fromCsv.body.summary, { ...zero, new: 11, newSetups: 3 });
  assert.deepEqual(fromCsv.body.errors, []);
  assert.deepEqual(fromCsv.body.warnings, []);
  assert.match(fromCsv.body.token, /^[0-9a-f]{64}$/);
  assert.deepEqual(fromCsv.body.changes.new[0], {
    row: 2,
    systemoneName: 'Testartist - Band',
    artistName: 'Testartist',
    setupName: 'Band',
    startDate: '2030-03-14',
    endDate: '2030-03-14',
    timeText: '20.00',
    venue: 'Engsalen',
    city: 'Herning',
    fee: '42500.00',
    tags: [{ key: 'new', label: 'Ny dato' }],
  });

  const fromXlsx = await preview(await fixture('shows.xlsx'), XLSX);
  assert.deepEqual(fromXlsx.body, fromCsv.body);
  assert.equal(await count('show'), 0);
  assert.equal(await count('setup'), 0);
});

test('apply opretter shows og setups, og samme fil igen giver 0 ændringer', async () => {
  const result = await importFile(csv);
  assert.deepEqual(result, { summary: { ...zero, new: 11, newSetups: 3 }, upToDate: false });
  assert.equal(await count('show'), 11);
  assert.equal(await count('setup'), 3);
  assert.equal((await pending()).filter((c) => c.kind === 'new').length, 11);

  const [engsalen] = await rows("SELECT fee, end_date::text AS end FROM show WHERE venue = 'Engsalen'");
  assert.equal(engsalen.fee, '42500.00');
  const [kornhuset] = await rows("SELECT end_date::text AS end FROM show WHERE venue = 'Kornhuset'");
  assert.equal(kornhuset.end, '2030-03-14');

  assert.deepEqual(await importFile(csv), { summary: zero, upToDate: true });
  assert.equal(await count('show_change'), 11);

  const events = await rows(
    `SELECT e.actor_user_id FROM security_event e JOIN security_event_type t ON t.id = e.type_id
     WHERE t.key = 'shows_imported'`,
  );
  assert.deepEqual(events, [{ actor_user_id: employee.id }, { actor_user_id: employee.id }]);
});

test('ændrede felter giver én ændring per felt, der følger FR-014', async () => {
  await importFile(csv);
  await approveAll();
  const moved = edit(['14.03.2030;14.03.2030;20.00', '15.03.2030;15.03.2030;20.00']);
  const timed = (time) => moved.replace(';21.30;', `;${time};`);

  const { body: plan } = await preview(timed('22.00'));
  assert.deepEqual(plan.summary, { ...zero, changed: 2 });
  const engsalen = plan.changes.changed.find((c) => c.show.venue === 'Engsalen');
  assert.deepEqual(engsalen.fields, [
    { field: 'start_date', label: 'Startdato', from: '14.03.2030', to: '15.03.2030' },
    { field: 'end_date', label: 'Slutdato', from: '14.03.2030', to: '15.03.2030' },
  ]);
  // 006: the preview places a moved show by its new date and marks the moved day
  assert.equal(engsalen.startDate, '2030-03-15');
  assert.deepEqual(engsalen.tags.map((t) => t.key), ['day']);
  await apply(timed('22.00'), plan.token);
  assert.equal(await count('show'), 11);
  await query("UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now() WHERE kind = 'changed'");

  await importFile(timed('23.00'));
  const time = (await pending()).filter((c) => c.field === 'time_text');
  assert.deepEqual(time, [{ venue: 'Kornhuset', kind: 'changed', field: 'time_text', oldValue: '21.30', newValue: '23.00' }]);
  const [reset] = await rows("SELECT coordinator_approved_at, sent_to_agent_at FROM show_change WHERE field_key = 'time_text'");
  assert.deepEqual(reset, { coordinator_approved_at: null, sent_to_agent_at: null });

  await importFile(timed('21.30'));
  assert.deepEqual((await pending()).map((c) => c.field), ['end_date', 'start_date']);
});

test('afventende "Ny" optager feltændringer', async () => {
  await importFile(csv);
  await query('UPDATE show_change SET coordinator_approved_at = now()');
  await importFile(edit([';21.30;', ';22.00;']));
  const kornhuset = (await pending()).filter((c) => c.venue === 'Kornhuset');
  assert.deepEqual(kornhuset.map((c) => c.kind), ['new']);
  assert.equal((await rows("SELECT count(*)::int AS n FROM show_change WHERE coordinator_approved_at IS NULL"))[0].n, 1);
});

test('kommende shows, der mangler, markeres, og fortid og aflyste røres ikke', async () => {
  await importFile(csv);
  await approveAll();
  const [setup] = await rows("SELECT id FROM setup WHERE systemone_name = 'Testartist - Band'");
  const past = await createShow({ setupId: setup.id, startDate: '2020-01-10', venue: 'Fortid' });
  const cancelled = await createShow({ setupId: setup.id, startDate: '2030-09-01', venue: 'Aflyst', presence: 'cancelled' });

  const { body: plan } = await preview(without('Havnepavillonen'));
  assert.deepEqual(plan.summary, { ...zero, missing: 1 });
  assert.deepEqual(plan.changes.missing.map((s) => s.venue), ['Havnepavillonen']);
  assert.deepEqual(plan.warnings, []);
  await apply(without('Havnepavillonen'), plan.token);
  const presence = async (id) => (await rows('SELECT presence FROM show WHERE id = $1', [id]))[0].presence;
  const havn = await showId('Havnepavillonen');
  assert.equal(await presence(havn), 'missing');
  assert.equal(await presence(past.id), 'present');
  assert.equal(await presence(cancelled.id), 'cancelled');
  assert.deepEqual(await pending(), [{ venue: 'Havnepavillonen', kind: 'missing', field: null, oldValue: null, newValue: null }]);

  // Back before the agent approved: the change goes away
  assert.deepEqual((await importFile(csv)).summary, zero);
  assert.equal(await presence(havn), 'present');
  assert.deepEqual(await pending(), []);

  // Back after it was cancelled: "returned"
  await query("UPDATE show SET presence = 'cancelled' WHERE id = $1", [havn]);
  assert.deepEqual((await importFile(csv)).summary, { ...zero, returned: 1 });
  assert.equal(await presence(havn), 'present');
  assert.deepEqual((await pending()).map((c) => c.kind), ['returned']);
});

test('mere end 10 % manglende giver en advarsel', async () => {
  await importFile(csv);
  const { body: plan } = await preview(csv.split('\r\n').slice(0, 2).join('\r\n'));
  assert.equal(plan.summary.missing, 10);
  assert.equal(plan.warnings.length, 1);
});

test('skift af venue og setup er ændringer, ikke dubletter (SC-002)', async () => {
  await importFile(csv);
  await approveAll();
  const file = edit(['Engsalen;', 'Engsalen Store Sal;'], ['Mølleladen;Randers;10.05.2030;10.05.2030;20.30;80 min;Testartist - Band', 'Mølleladen;Randers;10.05.2030;10.05.2030;20.30;80 min;Testartist - Duo']);
  const { body: plan } = await preview(file);
  assert.deepEqual(plan.summary, { ...zero, changed: 2 });
  await apply(file, plan.token);
  assert.equal(await count('show'), 11);
  assert.deepEqual((await pending()).map((c) => [c.field, c.newValue]), [
    ['venue', 'Engsalen Store Sal'],
    ['setup', 'Testartist - Duo'],
  ]);
});

test('mulige match kræver et gyldigt valg', async () => {
  await importFile(csv);
  await approveAll();
  const file = edit(['Engsalen;Herning;14.03.2030;14.03.2030', 'Nyt Sted;Herning;16.03.2030;16.03.2030']);
  const { body: plan } = await preview(file);
  assert.deepEqual(plan.summary, { ...zero, possible: 1 });
  const engsalen = await showId('Engsalen');
  assert.deepEqual(plan.possible[0].row, 2);
  assert.deepEqual(plan.possible[0].candidates.map((s) => s.id), [engsalen]);

  assert.equal((await apply(file, plan.token)).status, 400);
  assert.equal((await apply(file, plan.token, '2:999999')).status, 400);
  assert.equal((await apply(file, plan.token, '3:new')).status, 400);
  const res = await apply(file, plan.token, `2:${engsalen}`);
  assert.deepEqual(res.body, { summary: { ...zero, changed: 1, possible: 1 }, upToDate: false });
  assert.equal(await count('show'), 11);
});

test('ugyldige rækker giver fejl med rækkenumre, og apply giver 400', async () => {
  await importFile(csv);
  const body = await fixture('shows-invalid.csv');
  const res = await preview(body);
  assert.equal(res.status, 200);
  assert.deepEqual([...new Set(res.body.errors.map((e) => e.row))], [2, 3, 4, 5, 6, 7, 8]);
  assert.ok(res.body.errors.every((e) => e.message));
  assert.equal((await apply(body, res.body.token)).status, 400);
});

test('data ændret mellem preview og apply giver 409', async () => {
  const { body: plan } = await preview(csv);
  await createShow({ startDate: '2030-10-01' });
  assert.equal((await apply(csv, plan.token)).status, 409);
});

test('freelancere har ikke adgang', async () => {
  const asFreelancer = api(app.baseUrl, await sessionFor((await createFreelancer()).id));
  const res = await asFreelancer('/api/show-imports/preview', { method: 'POST', body: csv, type: CSV });
  assert.equal(res.status, 403);
});
