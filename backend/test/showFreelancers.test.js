import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, approveAllArtists, createEmployee, createShow, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';

// Contract 10-15: a show keeps its own copy of the setup's freelancers
let app;
let csv;
let employee;
let asEmployee;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  await setCoordinator(employee.id);
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
});

const rows = async (sql, params) => (await query(sql, params)).rows;
const showId = async (venue) => (await rows('SELECT id FROM show WHERE venue = $1', [venue]))[0].id;
const post = (path, body) => asEmployee(path, { method: 'POST', body });

async function importFile(body) {
  const { body: plan } = await asEmployee('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' });
  const res = await asEmployee(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
}

async function setupWith(systemoneName, ...people) {
  const { body: setup } = await post('/api/setups', { systemoneName });
  const ids = [];
  for (const name of people) {
    const email = `${name.toLowerCase()}.${Date.now()}@test.local`;
    const { body } = await post(`/api/setups/${setup.id}/members`, { name, email, phone: '+45 12345678', relation: 'Bassist' });
    ids.push(body.freelancerId);
  }
  return { ...setup, ids };
}

const show = async (venue) => (await asEmployee(`/api/shows/${await showId(venue)}`)).body;
const names = (members) => members.map((m) => m.name);

test('importen låser setuppets freelancere på nye shows; en ny freelancerliste ændrer dem først ved sync', async () => {
  const band = await setupWith('Testartist - Band', 'Anna');
  await importFile(csv);
  const engsalen = await show('Engsalen');
  assert.deepEqual(names(engsalen.members), ['Anna']);
  assert.deepEqual(engsalen.freelancersDiff, { added: [], removed: [] });
  assert.equal(engsalen.freelancersLockedAt, null);

  // A new freelancer list: Bo joins, Anna leaves the setup
  await post(`/api/setups/${band.id}/members`, { name: 'Bo', email: 'bo@test.local', phone: '+45 12345678', relation: 'Trommer' });
  await asEmployee(`/api/setups/${band.id}/members/${band.ids[0]}`, { method: 'DELETE' });
  // A past show of the artist stays as it was, also after the artist's sync
  const past = await createShow({ setupId: band.id, startDate: '2020-01-01', venue: 'Fortid' });

  const after = await show('Engsalen');
  assert.deepEqual(names(after.members), ['Anna']);
  assert.deepEqual(names(after.freelancersDiff.added), ['Bo']);
  assert.deepEqual(names(after.freelancersDiff.removed), ['Anna']);
  assert.equal((await asEmployee(`/api/artists/${band.artistId}`)).body.showsOutOfSync, 5);
  assert.deepEqual((await asEmployee(`/api/freelancers/${band.ids[0]}/shows`)).body.length, 5);

  assert.deepEqual((await post(`/api/shows/${after.id}/freelancers/sync`)).body, { added: 1, removed: 1 });
  assert.deepEqual(names((await show('Engsalen')).members), ['Bo']);
  assert.equal((await asEmployee(`/api/artists/${band.artistId}`)).body.showsOutOfSync, 4);

  assert.deepEqual((await post(`/api/artists/${band.artistId}/freelancers/sync`)).body, { shows: 4 });
  assert.equal((await asEmployee(`/api/artists/${band.artistId}`)).body.showsOutOfSync, 0);
  assert.deepEqual((await asEmployee(`/api/freelancers/${band.ids[0]}/shows`)).body, []);
  assert.deepEqual(await rows('SELECT * FROM show_freelancer WHERE show_id = $1', [past.id]), []);
  assert.equal((await post('/api/shows/999999/freelancers/sync')).status, 404);
  assert.equal((await post('/api/artists/999999/freelancers/sync')).status, 404);
});

test('et nyt setup giver showet det nye setups freelancere, og "Send til agenter" låser dem', async () => {
  await setupWith('Testartist - Band', 'Anna');
  await setupWith('Testartist - Duo', 'Cille');
  await importFile(csv);

  // From the import, and from a setup correction done in SystemOne
  await importFile(csv.replace('Kornhuset;Vejle;14.03.2030;;21.30;75 min;Testartist - Band', 'Kornhuset;Vejle;14.03.2030;;21.30;75 min;Testartist - Duo'));
  assert.deepEqual(names((await show('Kornhuset')).members), ['Cille']);
  const engsalen = await showId('Engsalen');
  const { body: correction } = await post(`/api/shows/${engsalen}/corrections`, { field: 'setup', value: 'Testartist - Duo', checkup: false });
  assert.deepEqual(names((await show('Engsalen')).members), ['Anna']);
  await post('/api/corrections/done', { ids: [correction.id] });
  assert.deepEqual(names((await show('Engsalen')).members), ['Cille']);

  await approveAllArtists(asEmployee);
  const { active } = (await asEmployee('/api/rounds/current')).body;
  await post(`/api/rounds/${active.id}/steps/review/approve`, {});
  await post(`/api/rounds/${active.id}/steps/corrections/approve`, { confirm: true });
  assert.equal((await post('/api/agent-checkups/send')).status, 200);

  const locked = await show('Kornhuset');
  assert.ok(locked.freelancersLockedAt);
  assert.deepEqual(locked.freelancersLockedBy, { id: employee.id, name: employee.name });
});
