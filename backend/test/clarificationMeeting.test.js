import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, createEmployee, createFreelancer, createSetup, createShow, resetDb, sessionFor, setAgent, startTestApp } from './helpers.js';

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

test('søgning på en freelancer finder deres shows hos alle artister, og to shows samme dag er dobbeltbooket (FR-008)', async () => {
  const anna = await createFreelancer();
  await query("UPDATE app_user SET name = 'Anna Dobbeltbooket' WHERE id = $1", [anna.id]);
  const [a, b] = [await createSetup(), await createSetup()];
  const sameDay = await createShow({ setupId: a.id, startDate: '2027-07-01' });
  // Two days that overlap the first
  const overlapping = await createShow({ setupId: b.id, startDate: '2027-06-30', endDate: '2027-07-01' });
  const later = await createShow({ setupId: b.id, startDate: '2027-08-01' });
  await createShow({ setupId: a.id, startDate: '2027-07-02' });
  for (const { id } of [sameDay, overlapping, later]) {
    await query("UPDATE show SET production_at = now() - interval '1 day' WHERE id = $1", [id]);
    await query("INSERT INTO show_freelancer (show_id, freelancer_user_id, relation, requested_at) VALUES ($1, $2, 'Bassist', now())", [id, anna.id]);
  }
  const { rows: [{ name: artistA }] } = await query('SELECT name FROM artist WHERE id = $1', [a.artistId]);
  const { rows: [{ name: artistB }] } = await query('SELECT name FROM artist WHERE id = $1', [b.artistId]);

  const alsoOn = async () => {
    const { status, body } = await call('/api/staffing/shows?q=anna+dobbelt&from=2027-01-01');
    assert.equal(status, 200);
    return body.items.map((s) => [s.id, s.members.find((m) => m.freelancerId === anna.id).alsoOn]);
  };
  assert.deepEqual(await alsoOn(), [[overlapping.id, [artistA]], [sameDay.id, [artistB]], [later.id, []]]);
  // The artist's staffing marks it too
  const { body: staffing } = await call(`/api/artists/${a.artistId}/staffing`);
  assert.deepEqual(staffing.shows.find((s) => s.id === sameDay.id).members[0].alsoOn, [artistB]);

  // A decline that counts frees the day on both shows
  await query(
    "INSERT INTO show_answer (show_id, freelancer_user_id, answer, reason, answered_at) VALUES ($1, $2, 'declined', 'Optaget', now() + interval '1 second')",
    [overlapping.id, anna.id],
  );
  assert.deepEqual(await alsoOn(), [[overlapping.id, []], [sameDay.id, []], [later.id, []]]);
});
