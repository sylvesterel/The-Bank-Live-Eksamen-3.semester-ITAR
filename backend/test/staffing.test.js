import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { dueAfter } from '../src/config/tasks.js';
import { getPool } from '../src/db/pool.js';
import * as setups from '../src/repositories/setups.js';
import { memberState } from '../src/staffing/memberState.js';
import {
  api,
  approveAllArtists,
  clearMail,
  createEmployee,
  createFreelancer,
  resetDb,
  sessionFor,
  setCoordinator,
  startTestApp,
} from './helpers.js';
import { artistId, events, importAt, MONDAY, roundApi, roundsAt, rows, showId } from './roundHelpers.js';

// 003: from the round's "send videre" to the freelancers' answers
let app;
let csv;
let employee;
let call;
let roundId;
let production;
let coordinator;
let testartist;
let freelancers;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  production = await createEmployee();
  coordinator = await createEmployee();
  await setCoordinator(coordinator.id);
  call = api(app.baseUrl, await sessionFor(employee.id));
  const as = roundApi(call);
  await importAt(csv, employee.id, MONDAY);
  roundId = (await roundsAt(MONDAY)).active.id;
  testartist = await artistId('Testartist');

  // Freelancers come from the setups, as after an artist import
  freelancers = { a: await createFreelancer(), b: await createFreelancer(), c: await createFreelancer() };
  await addToSetup('Testartist - Band', freelancers.a, 'Bassist');
  await addToSetup('Testartist - Band', freelancers.b, 'Trommeslager');
  await addToSetup('Testartist - Duo', freelancers.a, 'Bassist');
  await call(`/api/artists/${testartist}/freelancers/sync`, { method: 'POST' });

  await approveAllArtists(call);
  await as.approveStep(roundId, 'review');
  await as.approveStep(roundId, 'corrections');
  await as.send();
  await as.approveAgent(testartist);
});

async function addToSetup(systemoneName, freelancer, relation) {
  const [{ id }] = await rows('SELECT id FROM setup WHERE systemone_name = $1', [systemoneName]);
  await setups.addMember(getPool(), id, freelancer.id, relation);
}

const release = () => call(`/api/rounds/${roundId}/artists/${testartist}/release`, { method: 'POST' });
const staffing = async () => (await call(`/api/artists/${testartist}/staffing`)).body;
const approve = (showIds) => call(`/api/artists/${testartist}/staffing/approve`, { method: 'POST', body: { showIds } });
const send = (message) => call(`/api/artists/${testartist}/staffing/send`, { method: 'POST', body: { message } });
const as = async (user) => api(app.baseUrl, await sessionFor(user.id));
const answer = async (user, body) => (await as(user))('/api/my/answers', { method: 'POST', body });
const myShows = async (user) => (await (await as(user))('/api/my/shows')).body;
const tasksOf = async (user, type) => (await (await as(user))('/api/tasks')).body.filter((t) => t.type === type);

// Mailpit's list has no body; each message is fetched for its text
async function mails() {
  const { messages } = await (await fetch(`${process.env.MAILPIT_API_URL}/api/v1/messages`)).json();
  return Promise.all(messages.map(async ({ ID }) => (await fetch(`${process.env.MAILPIT_API_URL}/api/v1/message/${ID}`)).json()));
}
const to = (mail) => mail.To.map((t) => t.Address);

async function sendThree() {
  const ids = [await showId('Engsalen'), await showId('Kornhuset'), await showId('Kulturkajen')];
  await approve(ids);
  await clearMail();
  return send('Hej allesammen, glæder mig!');
}

test('memberState: spørgsmål, svar, frist og ny overdragelse', () => {
  const requestedAt = new Date('2030-01-07T10:00:00Z');
  const before = new Date('2030-01-07T11:00:00Z');
  const late = new Date('2030-01-20T11:00:00Z');
  assert.deepEqual(memberState({ requestedAt: null }, before), { state: 'unsent', dueAt: null });
  assert.equal(memberState({ requestedAt, productionAt: new Date('2030-01-08T00:00:00Z') }, before).state, 'unsent');
  assert.deepEqual(memberState({ requestedAt }, before), { state: 'awaiting', dueAt: dueAfter(requestedAt, 3) });
  assert.equal(memberState({ requestedAt }, late).state, 'assumed');
  assert.equal(memberState({ requestedAt, answer: 'declined', answeredAt: new Date('2030-01-08T00:00:00Z') }, late).state, 'declined');
  // An answer to an earlier request no longer counts (FR-012)
  assert.equal(memberState({ requestedAt, answer: 'accepted', answeredAt: new Date('2030-01-06T00:00:00Z') }, before).state, 'awaiting');
});

test('en artist sendt videre giver bemanding hos den produktionsansvarlige, ellers hos koordinatoren', async () => {
  assert.equal((await call(`/api/artists/${testartist}/production`, { method: 'PUT', body: { userId: production.id } })).status, 204);
  assert.deepEqual((await call(`/api/artists/${testartist}`)).body.production, { id: production.id, name: production.name, active: true });
  assert.equal((await call(`/api/artists/${testartist}/production`, { method: 'PUT', body: { userId: freelancers.a.id } })).status, 400);
  assert.equal(await events('artist_production_changed', employee.id), 1);
  assert.deepEqual((await staffing()).shows, []);

  assert.equal((await release()).status, 204);
  const { shows } = await staffing();
  assert.equal(shows.length, 8);
  assert.ok(shows.every((s) => s.state === 'approve'));
  assert.deepEqual(shows.find((s) => s.venue === 'Engsalen').members.map((m) => [m.name, m.relation, m.state]), [
    [freelancers.a.name, 'Bassist', 'unsent'],
    [freelancers.b.name, 'Trommeslager', 'unsent'],
  ]);
  const [task] = await tasksOf(production, 'staffing');
  assert.deepEqual([task.artist.id, task.assignee.id, task.counts.shows, task.mine, task.missingProduction], [testartist, production.id, 8, true, false]);

  // Without a production manager the coordinator answers for choosing one
  await call(`/api/artists/${testartist}/production`, { method: 'PUT', body: { userId: null } });
  const [orphan] = await tasksOf(coordinator, 'staffing');
  assert.deepEqual([orphan.missingProduction, orphan.assignee.id, orphan.mine], [true, coordinator.id, true]);
});

test('godkendelse er alt eller intet og kun for shows til bemanding', async () => {
  await release();
  const strandhallen = await showId('Strandhallen');
  const engsalen = await showId('Engsalen');
  assert.equal((await approve([engsalen, strandhallen])).status, 409);
  assert.equal((await staffing()).shows.find((s) => s.id === engsalen).state, 'approve');
  assert.deepEqual((await approve([engsalen, engsalen])).body, { approved: 1 });
  const show = (await staffing()).shows.find((s) => s.id === engsalen);
  assert.deepEqual([show.state, show.approvedBy], ['send', { id: employee.id, name: employee.name }]);
  assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 409);
});

test('"Send mail" giver hver freelancer én mail per artist uden honorar, og kun spurgte shows er synlige', async () => {
  await call(`/api/artists/${testartist}/production`, { method: 'PUT', body: { userId: production.id } });
  await release();
  assert.deepEqual((await sendThree()).body, { freelancers: 2, shows: 3 });

  const sent = await mails();
  assert.equal(sent.length, 2);
  const mailA = sent.find((m) => to(m)[0] === freelancers.a.email);
  assert.equal(mailA.Subject, 'Nye shows: Testartist');
  assert.match(mailA.Text, /Hej allesammen, glæder mig!/);
  assert.match(mailA.Text, /Engsalen/);
  assert.match(mailA.Text, /Kulturkajen/);
  assert.match(mailA.Text, /mine-shows\?artist=/);
  assert.doesNotMatch(mailA.Text, /42[.]?500|Honorar/);
  assert.doesNotMatch(sent.find((m) => to(m)[0] === freelancers.b.email).Text, /Kulturkajen/);
  assert.equal(await events('freelancers_requested', employee.id), 1);

  const mine = await myShows(freelancers.a);
  assert.deepEqual(mine.map((s) => [s.venue, s.state]), [['Engsalen', 'awaiting'], ['Kornhuset', 'awaiting'], ['Kulturkajen', 'awaiting']]);
  assert.ok(mine.every((s) => !('fee' in s) && !('breakeven' in s)));
  assert.equal((await myShows(freelancers.c)).length, 0);

  // A freelancer who stays on the setup keeps the request when the shows are updated (research §7)
  await addToSetup('Testartist - Band', freelancers.c, 'Guitarist');
  await call(`/api/artists/${testartist}/freelancers/sync`, { method: 'POST' });
  const engsalen = (await staffing()).shows.find((s) => s.venue === 'Engsalen');
  assert.deepEqual(engsalen.members.map((m) => m.state), ['awaiting', 'awaiting', 'unsent']);
  assert.equal(engsalen.state, 'send');
});

test('svar for mange shows; afvisning kræver begrundelse og giver én mail per artist og én notifikation', async () => {
  await call(`/api/artists/${testartist}/production`, { method: 'PUT', body: { userId: production.id } });
  await release();
  await sendThree();
  const [engsalen, kornhuset, kulturkajen] = [await showId('Engsalen'), await showId('Kornhuset'), await showId('Kulturkajen')];
  await clearMail();

  assert.deepEqual((await answer(freelancers.a, { showIds: [engsalen, kulturkajen], answer: 'accepted' })).body, { answered: 2 });
  assert.equal((await answer(freelancers.a, { showIds: [kornhuset], answer: 'declined' })).status, 400);
  assert.equal((await answer(freelancers.a, { showIds: [kornhuset], answer: 'declined', reason: '  ' })).status, 400);
  assert.equal((await answer(freelancers.c, { showIds: [engsalen], answer: 'accepted' })).status, 404);
  assert.equal((await answer(freelancers.a, { showIds: [kornhuset, await showId('Strandhallen')], answer: 'accepted' })).status, 404);
  assert.deepEqual((await mails()).length, 0);

  const reason = 'Jeg er på ferie';
  assert.equal((await answer(freelancers.b, { showIds: [engsalen, kornhuset], answer: 'declined', reason })).status, 200);
  const [mail] = await mails();
  assert.equal((await mails()).length, 1);
  assert.deepEqual([to(mail), mail.Cc.map((c) => c.Address), mail.ReplyTo.map((r) => r.Address)], [[production.email], [freelancers.b.email], [freelancers.b.email]]);
  assert.match(mail.Text, /Engsalen[\s\S]*Kornhuset[\s\S]*Jeg er på ferie/);

  const mine = await myShows(freelancers.a);
  assert.deepEqual(mine.map((s) => s.state), ['accepted', 'awaiting', 'accepted']);

  let [notice] = await tasksOf(production, 'declines');
  assert.deepEqual([notice.artist.id, notice.counts.declines, notice.assignee.id], [testartist, 2, production.id]);
  const page = await staffing();
  assert.deepEqual(page.declines.map((d) => [d.venue, d.reason]), [['Engsalen', reason], ['Kornhuset', reason]]);
  assert.deepEqual(page.shows.find((s) => s.id === engsalen).members.map((m) => m.state), ['accepted', 'declined']);

  const seen = (declines) => call(`/api/artists/${testartist}/staffing/declines/seen`, { method: 'POST', body: { declines } });
  assert.deepEqual((await seen([{ showId: engsalen, freelancerId: freelancers.b.id }])).body, { seen: 1 });
  [notice] = await tasksOf(production, 'declines');
  assert.equal(notice.counts.declines, 1);
  await seen(page.declines.map(({ showId: id, freelancerId }) => ({ showId: id, freelancerId })));
  assert.deepEqual(await tasksOf(production, 'declines'), []);

  // A decline stays with the freelancer after the production manager replaces them (FR-014)
  await call(`/api/shows/${engsalen}/freelancers/${freelancers.b.id}`, { method: 'DELETE' });
  const show = (await staffing()).shows.find((s) => s.id === engsalen);
  assert.deepEqual(show.formerDeclines.map((d) => [d.name, d.reason]), [[freelancers.b.name, reason]]);
  const history = (await call(`/api/freelancers/${freelancers.b.id}/shows`)).body;
  assert.deepEqual(history.find((s) => s.id === engsalen).answer.reason, reason);
  assert.deepEqual((await myShows(freelancers.b)).map((s) => s.venue), ['Kornhuset']);
});

test('uden produktionsansvarlig går afvisningen til koordinatoren', async () => {
  await release();
  await sendThree();
  await clearMail();
  await answer(freelancers.a, { showIds: [await showId('Kulturkajen')], answer: 'declined', reason: 'Syg' });
  const [mail] = await mails();
  assert.deepEqual(to(mail), [coordinator.email]);
  const [notice] = await tasksOf(coordinator, 'declines');
  assert.equal(notice.assignee.id, coordinator.id);
});
