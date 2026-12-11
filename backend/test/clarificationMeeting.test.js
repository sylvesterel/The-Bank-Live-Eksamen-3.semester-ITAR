import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { api, createEmployee, createSetup, createShow, resetDb, sessionFor, startTestApp } from './helpers.js';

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
