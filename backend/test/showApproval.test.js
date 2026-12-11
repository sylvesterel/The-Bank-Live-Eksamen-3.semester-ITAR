import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, approveAllArtists, approveArtist, closeActiveRound, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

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
  asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  await importFile(csv);
});

async function importFile(body) {
  await closeActiveRound();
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

const artistNamed = async (name) => (await rows('SELECT id FROM artist WHERE name = $1', [name]))[0].id;

test('koordinatoren godkender de viste shows for én artist og registrerer hvem og hvornår (FR-015)', async () => {
  const engsalen = await showId('Engsalen');
  const testartist = await artistNamed('Testartist');
  const anden = await artistNamed('Anden Artist');
  const one = await approve({ artistId: testartist, showIds: [engsalen] });
  assert.deepEqual(one.body, { approved: 1 });
  const [change] = await rows('SELECT * FROM show_change WHERE show_id = $1', [engsalen]);
  assert.equal(change.coordinator_approved_by, employee.id);
  assert.ok(change.coordinator_approved_at);
  assert.equal(change.sent_to_agent_at, null);
  assert.equal(await awaiting(), 10);
  assert.deepEqual(await approvals(), [{ n: 1 }]);

  // Only the artist's own shows, and never without both
  assert.deepEqual((await approve({ artistId: testartist, showIds: [await showId('Strandhallen')] })).body, { approved: 0 });
  assert.equal((await approve({ showIds: [engsalen] })).status, 400);
  assert.equal((await approve({ artistId: testartist })).status, 400);
  assert.deepEqual((await approveArtist(asEmployee, anden)).body, { approved: 3 });
  assert.deepEqual((await approveArtist(asEmployee, testartist)).body, { approved: 7 });
  assert.equal(await awaiting(), 0);
  assert.deepEqual(await approvals(), [{ n: 3 }]);

  const { body: show } = await asEmployee(`/api/shows/${engsalen}`);
  assert.equal(show.state, 'pending');
  assert.deepEqual(show.changes.map((c) => [c.kind, c.step]), [['new', 'ready']]);
});

// One approval: the open correction stands on the show and is fixed in SystemOne in parallel (FR-024)
test('en artist med en åben koordinatorrettelse godkendes som de andre', async () => {
  const anden = await artistNamed('Anden Artist');
  await asEmployee(`/api/shows/${await showId('Strandhallen')}/corrections`, {
    method: 'POST',
    body: { field: 'city', value: 'Nørresundby', checkup: false },
  });
  assert.deepEqual((await approveArtist(asEmployee, anden)).body, { approved: 3 });
  assert.equal(await awaiting(), 8);

  const { body: rounds } = await asEmployee('/api/rounds/current');
  assert.deepEqual(rounds.active.artists.map((a) => [a.name, a.state]), [['Anden Artist', 'approved'], ['Testartist', 'pending']]);
});

test('at godkende noget, der ikke afventer koordinatoren, ændrer intet', async () => {
  const engsalen = await showId('Engsalen');
  const artistId = await artistNamed('Testartist');
  await approve({ artistId, showIds: [engsalen] });
  const before = await rows('SELECT * FROM show_change ORDER BY id');
  assert.deepEqual((await approve({ artistId, showIds: [engsalen] })).body, { approved: 0 });
  assert.deepEqual((await approve({ artistId, showIds: [999999] })).body, { approved: 0 });
  assert.deepEqual(await rows('SELECT * FROM show_change ORDER BY id'), before);
  assert.deepEqual(await approvals(), [{ n: 1 }]);
});

test('en ny import, der ændrer et godkendt felt igen, afventer koordinatoren igen', async () => {
  await approveAllArtists(asEmployee);
  // Fully approved, so the next change of the field is a "changed" of its own
  await query('UPDATE show_change SET sent_to_agent_at = now(), agent_approved_at = now()');
  await importFile(csv.replace(';21.30;', ';22.00;'));
  await approveAllArtists(asEmployee);
  await importFile(csv.replace(';21.30;', ';23.00;'));

  const { body: show } = await asEmployee(`/api/shows/${await showId('Kornhuset')}`);
  assert.equal(show.state, 'pending');
  assert.deepEqual(show.tags, [{ key: 'time', label: 'Ændret tid' }]);
  assert.deepEqual(
    show.changes.map(({ kind, field, label, oldValue, newValue, step }) => ({ kind, field, label, oldValue, newValue, step })),
    [{ kind: 'changed', field: 'time_text', label: 'Tidspunkt', oldValue: '21.30', newValue: '23.00', step: 'coordinator' }],
  );
});

const approveAgent = (body) => asEmployee('/api/show-changes/approve', { method: 'POST', body: { stage: 'agent', ...body } });
const artistOf = async (id) => (await rows('SELECT st.artist_id AS id FROM show s JOIN setup st ON st.id = s.setup_id WHERE s.id = $1', [id]))[0].id;
// Approved by the coordinator and sent, so every show is in an open check-up
const sendAll = async () => {
  await approveAllArtists(asEmployee);
  await query('UPDATE show_change SET sent_to_agent_at = now()');
};

test('agentgodkendelse giver "Godkendt", også med en åben agentrettelse', async () => {
  await sendAll();
  const kornhuset = await showId('Kornhuset');
  const artistId = await artistOf(kornhuset);
  const body = { field: 'time_text', value: '22.00', checkup: true };
  assert.equal((await asEmployee(`/api/shows/${kornhuset}/corrections`, { method: 'POST', body })).status, 201);
  assert.equal((await approveAgent({ showIds: [kornhuset] })).status, 400);
  assert.deepEqual((await approveAgent({ artistId, showIds: [kornhuset] })).body, { approved: 1 });

  const { body: show } = await asEmployee(`/api/shows/${kornhuset}`);
  assert.deepEqual([show.state, show.changes, show.timeText], ['approved', [], '22.00']);
  assert.equal(show.corrections[0].resolution, null);
  const [change] = await rows('SELECT agent_approved_by FROM show_change WHERE show_id = $1', [kornhuset]);
  assert.equal(change.agent_approved_by, employee.id);
});

// Without a round it is no part of the agent's check-up: it waits in "Ret i SystemOne"
// A show in a check-up is corrected on the check-up page, never from Shows, so the agent sees every change (C1)
test('et show i tjek-up kan ikke rettes uden om tjek-up', async () => {
  await sendAll();
  const kornhuset = await showId('Kornhuset');
  const body = { field: 'venue', value: 'Kornhuset Vejle', checkup: false };
  assert.equal((await asEmployee(`/api/shows/${kornhuset}/corrections`, { method: 'POST', body })).status, 409);
  const { body: show } = await asEmployee(`/api/shows/${kornhuset}`);
  assert.deepEqual([show.venue, show.corrections], ['Kornhuset', []]);
});

test('en godkendt "Mangler i SystemOne" giver "Aflyst" og aldrig "Godkendt"', async () => {
  await sendAll();
  await query('UPDATE show_change SET agent_approved_at = now()');
  await importFile(csv.split('\n').filter((line) => !line.startsWith('Havnepavillonen')).join('\n'));
  await sendAll();
  const havnepavillonen = await showId('Havnepavillonen');
  assert.deepEqual((await approveAgent({ artistId: await artistOf(havnepavillonen) })).body, { approved: 1 });
  const { body: show } = await asEmployee(`/api/shows/${havnepavillonen}`);
  assert.deepEqual([show.presence, show.state], ['cancelled', 'cancelled']);
});

test('en ny import på et felt, der afventer agenten, sender det tilbage til koordinatoren', async () => {
  await sendAll();
  await query('UPDATE show_change SET agent_approved_at = now()');
  await importFile(csv.replace(';21.30;', ';22.00;'));
  await sendAll();
  await importFile(csv.replace(';21.30;', ';23.00;'));
  const kornhuset = await showId('Kornhuset');
  const { body: show } = await asEmployee(`/api/shows/${kornhuset}`);
  assert.deepEqual(show.changes.map((c) => [c.oldValue, c.newValue, c.step]), [['21.30', '23.00', 'coordinator']]);
  assert.deepEqual((await approveAgent({ artistId: await artistOf(kornhuset) })).body, { approved: 0 });
});

test('freelancere har ikke adgang', async () => {
  const asFreelancer = api(app.baseUrl, await sessionFor((await createFreelancer()).id));
  assert.equal((await asFreelancer('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', artistId: 1, showIds: [] } })).status, 403);
  assert.equal((await asFreelancer('/api/tasks')).status, 403);
  assert.equal(await awaiting(), 11);
});
