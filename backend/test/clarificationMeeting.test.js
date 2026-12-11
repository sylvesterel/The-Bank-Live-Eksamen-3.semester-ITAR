import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { api, createEmployee, createSetup, createShow, resetDb, sessionFor, setAgent, startTestApp } from './helpers.js';

// 006: the changes after the clarification meeting with the customer
let app;
let call;

before(async () => {
  app = await startTestApp();
  await resetDb();
  call = api(app.baseUrl, await sessionFor((await createEmployee()).id));
});

after(() => app.close());

test('GET /shows med from og to giver kun periodens shows (FR-003)', async () => {
  const { id: setupId, artistId } = await createSetup();
  const [, summer] = await Promise.all(['2027-04-30', '2027-07-01', '2028-07-01'].map((startDate) => createShow({ setupId, startDate })));
  const res = await call(`/api/shows?artistId=${artistId}&period=all&from=2027-05-01&to=2027-09-30`);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.items.map((s) => s.id), [summer.id]);
});

test('agenten melder et manglende show for sin artist, ingen andre medarbejdere (FR-006, FR-007)', async () => {
  const agent = await createEmployee();
  const asAgent = api(app.baseUrl, await sessionFor(agent.id));
  const [own, other] = [await createSetup(), await createSetup()];
  await setAgent(own.artistId, agent.id);
  const report = (artistId) => ({ method: 'POST', body: { artistId, startDate: '2027-07-01', note: 'Kl. 20, fuldt band' } });

  const { status, body } = await asAgent('/api/missing-shows', report(own.artistId));
  assert.equal(status, 201);
  assert.equal((await call('/api/missing-shows', report(own.artistId))).status, 403);
  assert.equal((await asAgent('/api/missing-shows', report(other.artistId))).status, 403);

  const { body: listed } = await call(`/api/missing-shows?artistId=${own.artistId}`);
  assert.deepEqual(listed.map((m) => [m.id, m.createdBy.id]), [[body.id, agent.id]]);
  assert.deepEqual((await call(`/api/missing-shows?artistId=${other.artistId}`)).body, []);
});
