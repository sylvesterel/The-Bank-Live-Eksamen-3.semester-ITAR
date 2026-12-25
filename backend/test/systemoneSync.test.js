import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { startTestApp } from './helpers.js';
import { rows } from './roundHelpers.js';
import { automaticOffice, SHOWS, startSystemone } from './systemoneHelpers.js';

// The shows' way in from SystemOne's API; what the rounds do with them is in automation.test.js
let app;
let systemone;
let store;
let as;

before(async () => {
  systemone = await startSystemone();
  app = await startTestApp();
});
after(async () => {
  systemone.close();
  await app.close();
});
beforeEach(async () => {
  store = systemone.start();
  ({ as } = await automaticOffice(app));
});

const shows = () => rows('SELECT id, systemone_id AS "systemoneId", venue, start_date::text AS "startDate", presence FROM show ORDER BY id');
const changes = () => rows('SELECT show_id AS "showId", kind, field_key AS field FROM show_change ORDER BY id');
const sync = async () => {
  const { status, body } = await as.coordinator.sync();
  assert.equal(status, 200, JSON.stringify(body));
  return body;
};
const problem = async () => (await as.coordinator.current()).automation.problem;
// As if the round had been approved all the way, so only what happens next shows as changes
const approveAll = () => rows('DELETE FROM show_change');

test('webhook: kun en rigtig signatur over de rå bytes henter shows, og i manuel drift sker der intet', async () => {
  await approveAll();
  store.update('S1-1', { venue: 'Ny Sal' });
  const body = JSON.stringify({ id: crypto.randomUUID(), event: 'show.updated', showId: 'S1-1', occurredAt: new Date().toISOString() });
  const sign = (text, secret = 'test-secret') => `sha256=${createHmac('sha256', secret).update(text).digest('hex')}`;
  const ring = async (signature, text = body) =>
    (await fetch(`${app.baseUrl}/api/systemone/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(signature && { 'X-SystemOne-Signature': signature }) },
      body: text,
    })).status;

  for (const signature of [null, 'sha256=', sign(body, 'forkert'), sign(`${body} `), sign(body).slice(0, -1)]) {
    assert.equal(await ring(signature), 401, signature);
  }
  assert.equal(await ring(sign('ikke json'), 'ikke json'), 400);
  assert.equal((await shows())[0].venue, 'Engsalen');

  const back = systemone.stop();
  assert.equal(await ring(sign(body)), 502);
  back();
  await as.admin.set({ automatic: false });
  assert.equal(await ring(sign(body)), 204);
  assert.equal((await shows())[0].venue, 'Engsalen');

  assert.equal((await as.admin.set({ automatic: true })).status, 204);
  store.update('S1-1', { venue: 'Endnu en sal' });
  assert.equal(await ring(sign(body)), 204);
  assert.equal((await shows())[0].venue, 'Endnu en sal');
});

test('et flyttet show er det samme show, også når både dato og sted er nye og det flytter til fortiden', async () => {
  await approveAll();
  const [{ id }] = await shows();
  store.update('S1-1', { venue: 'VoxHall', city: 'Aarhus', startDate: '2030-09-01', endDate: '2030-09-01' });
  assert.deepEqual((await sync()).summary, { new: 0, changed: 1, missing: 0, returned: 0, possible: 0, newSetups: 0 });
  assert.deepEqual((await changes()).map((c) => [c.showId, c.field]).sort(), ['city', 'end_date', 'start_date', 'venue'].map((f) => [id, f]));

  store.update('S1-1', { startDate: '2020-01-01', endDate: '2020-01-01' });
  assert.equal((await sync()).summary.changed, 1);
  store.update('S1-1', { startDate: '2030-10-01', endDate: '2030-10-01' });
  assert.equal((await sync()).summary.changed, 1);
  assert.deepEqual((await shows()).map((s) => s.systemoneId), ['S1-1', 'S1-2', 'S1-3']);
  assert.equal((await shows())[0].startDate, '2030-10-01');
});

test('et oprettet show er nyt, et slettet mangler, og et afholdt show, vi ikke kender, hentes ikke', async () => {
  await approveAll();
  const [{ artist_id: artistId }] = await rows("SELECT id AS artist_id FROM artist WHERE name = 'Testartist'");
  await as.coordinator.call('/api/missing-shows', { method: 'POST', body: { artistId, startDate: '2030-08-01' } });
  store.create({ artist: 'Testartist - Band', venue: 'Posten', startDate: '2030-08-01' });
  store.create({ artist: 'Testartist - Band', venue: 'Posten', startDate: '2020-08-01' });
  store.remove('S1-2');
  assert.deepEqual((await sync()).summary, { new: 1, changed: 0, missing: 1, returned: 0, possible: 0, newSetups: 0 });
  assert.deepEqual((await shows()).map((s) => [s.systemoneId, s.presence]), [
    ['S1-1', 'present'], ['S1-2', 'missing'], ['S1-3', 'present'], ['S1-1001', 'present'],
  ]);
  // The show the agent asked for has come
  assert.deepEqual((await as.coordinator.call('/api/missing-shows')).body, []);
});

test('en række, der ikke kan læses, springes over uden at aflyse sit show', async () => {
  await approveAll();
  store.update('S1-1', { venue: 'x'.repeat(301) });
  store.update('S1-3', { time: '19.00' });
  assert.deepEqual((await sync()).summary, { new: 0, changed: 1, missing: 0, returned: 0, possible: 0, newSetups: 0 });
  assert.deepEqual((await shows()).map((s) => s.presence), ['present', 'present', 'present']);
  assert.match(await problem(), /S1-1: Venue er for lang/);

  // Not linked yet, it could be any of the shows without a link, so none of them is missing
  await rows('UPDATE show SET systemone_id = NULL');
  assert.equal((await sync()).summary.missing, 0);
  store.update('S1-1', { venue: 'Engsalen' });
  assert.deepEqual([(await sync()).upToDate, await problem()], [true, null]);
});

test('den første hentning knytter shows fra et udtræk til SystemOnes uden ændringer', async () => {
  await rows('UPDATE show SET systemone_id = NULL');
  assert.equal((await sync()).upToDate, true);
  assert.deepEqual((await shows()).map((s) => s.systemoneId), ['S1-1', 'S1-2', 'S1-3']);
});

test('et tomt svar eller et SystemOne, der er nede, ændrer intet, og siderne virker stadig', async () => {
  await approveAll();
  for (const { id } of SHOWS) store.remove(id);
  const empty = await as.coordinator.sync();
  assert.deepEqual([empty.status, empty.body.error.code], [502, 'systemone_unavailable']);
  assert.match(await problem(), /uden shows/);

  systemone.stop();
  assert.equal((await as.coordinator.sync()).status, 502);
  assert.equal(await problem(), 'SystemOne svarer ikke. Prøv igen.');
  assert.deepEqual((await shows()).map((s) => s.presence), ['present', 'present', 'present']);

  systemone.start();
  await sync();
  assert.equal(await problem(), null);
});
