import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, clearMail, createEmployee, latestMail, resetDb, sessionFor, startTestApp } from './helpers.js';

const CSV = 'text/csv';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url));

let app;
let employee;
let asEmployee;
let csv;

before(async () => {
  app = await startTestApp();
  csv = (await fixture('artists.csv')).toString('utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
});

const preview = (body, type = CSV) =>
  asEmployee('/api/artist-imports/preview', { method: 'POST', body, type });
const apply = (body, token, type = CSV) =>
  asEmployee(`/api/artist-imports/apply?token=${token}`, { method: 'POST', body, type });

async function importFile(body) {
  const { body: plan } = await preview(body);
  const res = await apply(body, plan.token);
  assert.equal(res.status, 200);
  return res.body;
}

const withoutLines = (...needles) =>
  csv
    .split('\r\n')
    .filter((line) => !needles.some((n) => line.includes(n)))
    .join('\r\n');

const count = async (table) => (await query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
const zero = {
  newArtists: 0,
  newSetups: 0,
  newFreelancers: 0,
  updatedFreelancers: 0,
  addedMembers: 0,
  changedRelations: 0,
  removedMembers: 0,
};

test('preview af .csv og .xlsx giver samme plan og ændrer intet', async () => {
  const fromCsv = await preview(csv);
  assert.equal(fromCsv.status, 200);
  assert.deepEqual(fromCsv.body.summary, {
    ...zero,
    newArtists: 1,
    newSetups: 3,
    newFreelancers: 4,
    addedMembers: 6,
  });
  assert.deepEqual(fromCsv.body.errors, []);
  assert.match(fromCsv.body.token, /^[0-9a-f]{64}$/);

  const fromXlsx = await preview(await fixture('artists.xlsx'), XLSX);
  assert.deepEqual(fromXlsx.body, fromCsv.body);
  assert.equal(await count('artist'), 0);
  assert.equal(await count('app_user'), 1);
});

test('apply opretter alt uden at sende mails, og samme fil igen giver 0 ændringer', async () => {
  await clearMail();
  const summary = await importFile(csv);
  assert.equal(summary.addedMembers, 6);

  const anna = await query(
    `SELECT count(*)::int AS n FROM setup_member m JOIN app_user u ON u.id = m.freelancer_user_id
     WHERE u.email = 'anna@example.com'`,
  );
  assert.equal(anna.rows[0].n, 3);
  assert.equal(await latestMail(), null);

  const again = await preview(csv);
  assert.deepEqual(again.body.summary, zero);

  const events = await query(
    `SELECT e.actor_user_id FROM security_event e JOIN security_event_type t ON t.id = e.type_id
     WHERE t.key = 'artists_imported'`,
  );
  assert.deepEqual(events.rows, [{ actor_user_id: employee.id }]);
});

test('en fil uden én person fjerner kun den tilknytning', async () => {
  await importFile(csv);
  await asEmployee('/api/setups', { method: 'POST', body: { systemoneName: 'Anden Artist - Band' } });

  // Solo is left out entirely, so its member must stay
  const reduced = withoutLines('Bo Berg', 'Testartist - Solo');
  const { body: plan } = await preview(reduced);
  assert.deepEqual(plan.summary, { ...zero, removedMembers: 1 });
  assert.deepEqual(plan.changes.removedMembers, [
    { systemoneName: 'Testartist - Band', email: 'bo@example.com', name: 'Bo Berg', relation: 'Bassist' },
  ]);

  assert.equal((await apply(reduced, plan.token)).status, 200);
  assert.equal(await count('setup_member'), 5);
  assert.equal(await count('setup'), 4);
  assert.equal((await query("SELECT 1 FROM app_user WHERE email = 'bo@example.com'")).rowCount, 1);
});

test('ugyldige rækker giver fejl med rækkenumre, og apply giver 400', async () => {
  const body = await fixture('artists-invalid.csv');
  const res = await preview(body);
  assert.equal(res.status, 200);
  assert.deepEqual([...new Set(res.body.errors.map((e) => e.row))], [2, 3, 4, 5, 6]);
  assert.equal((await apply(body, res.body.token)).status, 400);
  assert.equal(await count('artist'), 0);
});

test('en medarbejdermail i filen giver en fejlrække', async () => {
  const body = `Artist;Navn;Email;Telefon;Relation\nTestartist - Band;Medarbejder;${employee.email};12345678;Bassist`;
  const res = await preview(body);
  assert.deepEqual(
    res.body.errors.map((e) => e.row),
    [2],
  );
});

test('data ændret mellem preview og apply giver 409', async () => {
  const { body: plan } = await preview(csv);
  await asEmployee('/api/setups', { method: 'POST', body: { systemoneName: 'Testartist - Band' } });
  const res = await apply(csv, plan.token);
  assert.equal(res.status, 409);
  assert.equal(await count('app_user'), 1);
});

test('en deaktiveret freelancer forbliver deaktiveret', async () => {
  await importFile(csv);
  const { rows } = await query("SELECT id FROM app_user WHERE email = 'bo@example.com'");
  await asEmployee(`/api/freelancers/${rows[0].id}`, { method: 'PATCH', body: { isActive: false } });

  const summary = await importFile(csv.replace('23456789', '99999999'));
  assert.equal(summary.updatedFreelancers, 1);
  const bo = await query('SELECT u.is_active, f.phone FROM app_user u JOIN freelancer f ON f.user_id = u.id WHERE u.id = $1', [
    rows[0].id,
  ]);
  assert.deepEqual(bo.rows[0], { is_active: false, phone: '99999999' });
});

test('filer, der ikke kan læses, afvises', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
  assert.equal((await preview(png)).status, 400);

  const zip = Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.alloc(100)]);
  assert.equal((await preview(zip, XLSX)).status, 400);

  const latin1 = await preview(Buffer.from('Artist;Navn;Email;Telefon;Relation\nA - B;Søren;s@example.com;12345678;Bas', 'latin1'));
  assert.equal(latin1.status, 400);
  assert.match(latin1.body.error.message, /CSV UTF-8/);

  const wrongType = await preview(csv, 'image/png');
  assert.equal(wrongType.status, 415);
  assert.equal(wrongType.body.error.message, 'Filtypen understøttes ikke');
  assert.equal((await preview(Buffer.alloc(0))).status, 400);
  assert.equal((await preview('Artist;Navn;Email;Telefon\nA - B;X;x@example.com;12345678')).status, 400);

  const tooBig = await preview(Buffer.alloc(2 * 1024 * 1024 + 1, 'a'));
  assert.equal(tooBig.status, 413);
  assert.equal(tooBig.body.error.message, 'Filen er for stor (maks 2 MB)');
});
