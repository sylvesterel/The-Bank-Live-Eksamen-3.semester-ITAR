import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { dueAfter } from '../src/config/tasks.js';
import { getPool } from '../src/db/pool.js';
import * as setups from '../src/repositories/setups.js';
import * as staffingRepo from '../src/repositories/staffing.js';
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
  await addToSetup('Anden Artist - Band', freelancers.a, 'Bassist');
  await call(`/api/artists/${testartist}/freelancers/sync`, { method: 'POST' });
  await call(`/api/artists/${await artistId('Anden Artist')}/freelancers/sync`, { method: 'POST' });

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

// Sent on and to production, as the coordinator does in steps 5-7 (FR-021)
async function release(id = testartist) {
  await call(`/api/rounds/${roundId}/artists/${id}/release`, { method: 'POST' });
  return call(`/api/rounds/${roundId}/artists/${id}/production`, { method: 'POST', body: {} });
}
const staffing = async () => (await call(`/api/artists/${testartist}/staffing`)).body;
// With the hand-over the artist's page shows, as the page sends it; a show not on the page gets a time of its own
async function approve(showIds, id = testartist) {
  const { shows } = (await call(`/api/artists/${id}/staffing`)).body;
  const productionAt = (showId) => shows.find((s) => s.id === showId)?.productionAt ?? new Date(0).toISOString();
  const body = { shows: showIds.map((showId) => ({ id: showId, productionAt: productionAt(showId) })) };
  return call(`/api/artists/${id}/staffing/approve`, { method: 'POST', body });
}
const send = (message, id = testartist) => call(`/api/artists/${id}/staffing/send`, { method: 'POST', body: { message } });
const seen = (declines) => call(`/api/artists/${testartist}/staffing/declines/seen`, { method: 'POST', body: { declines } });
const setProduction = (id, user) => call(`/api/artists/${id}/production`, { method: 'PUT', body: { userId: user.id } });
const showOf = async (venue) => (await staffing()).shows.find((s) => s.venue === venue);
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

test('en artist sendt til produktion giver bemanding hos den produktionsansvarlige, ellers hos koordinatoren', async () => {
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

test('menuens bemanding tæller showene og svarene per artist som artistens egen side', async () => {
  await setProduction(testartist, production);
  await release();
  const engsalen = await showId('Engsalen');
  await approve([engsalen]);
  await send();
  const own = (await staffing()).shows;
  const row = (await call('/api/staffing')).body.find((a) => a.id === testartist);
  const count = (state) => own.filter((s) => s.state === state).length;
  assert.deepEqual(row.production, { id: production.id, name: production.name });
  assert.deepEqual(row.shows, { approve: count('approve'), send: count('send'), replace: count('replace'), sent: count('sent') });
  assert.equal(row.answers.awaiting, own.find((s) => s.id === engsalen).members.length);
  assert.equal(row.nextDate, own[0].startDate);
});

test('"Send mail" giver hver freelancer én mail per artist uden honorar, og kun spurgte shows er synlige', async () => {
  await call(`/api/artists/${testartist}/production`, { method: 'PUT', body: { userId: production.id } });
  await release();
  assert.deepEqual((await sendThree()).body, { freelancers: 2, shows: 3, removed: 0 });

  const sent = await mails();
  assert.equal(sent.length, 2);
  const mailA = sent.find((m) => to(m)[0] === freelancers.a.email);
  assert.equal(mailA.Subject, 'Nye shows: Testartist');
  // One list by date, each show marked new, and no word of changes
  assert.match(mailA.Text, /- NY DATO: [^\n]*Engsalen[\s\S]*- NY DATO: [^\n]*Kulturkajen/);
  assert.doesNotMatch(mailA.Text, /ÆNDRET|tidligere svar/);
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

  // Markup in a reason is the freelancer's text, not HTML in the production manager's inbox
  const reason = '<b>Jeg er på ferie</b>\nTil august';
  assert.equal((await answer(freelancers.b, { showIds: [engsalen, kornhuset], answer: 'declined', reason })).status, 200);
  const [mail] = await mails();
  assert.equal((await mails()).length, 1);
  assert.deepEqual([to(mail), mail.Cc.map((c) => c.Address), mail.ReplyTo.map((r) => r.Address)], [[production.email], [freelancers.b.email], [freelancers.b.email]]);
  assert.match(mail.Text, /Engsalen[\s\S]*Kornhuset[\s\S]*Jeg er på ferie/);
  assert.ok(mail.HTML.includes('&lt;b&gt;Jeg er på ferie&lt;/b&gt;<br>Til august') && !mail.HTML.includes('<b>Jeg'), mail.HTML);

  const mine = await myShows(freelancers.a);
  assert.deepEqual(mine.map((s) => s.state), ['accepted', 'awaiting', 'accepted']);

  let [notice] = await tasksOf(production, 'declines');
  assert.deepEqual([notice.artist.id, notice.counts.declines, notice.assignee.id], [testartist, 2, production.id]);
  const page = await staffing();
  assert.deepEqual(page.declines.map((d) => [d.venue, d.reason]), [['Engsalen', reason], ['Kornhuset', reason]]);
  assert.deepEqual(page.shows.find((s) => s.id === engsalen).members.map((m) => m.state), ['accepted', 'declined']);

  const [first] = page.declines;
  assert.deepEqual((await seen([{ showId: first.showId, freelancerId: first.freelancerId, answeredAt: first.answeredAt }])).body, { seen: 1 });
  [notice] = await tasksOf(production, 'declines');
  assert.equal(notice.counts.declines, 1);
  await seen(page.declines.map(({ showId: id, freelancerId, answeredAt }) => ({ showId: id, freelancerId, answeredAt })));
  assert.deepEqual(await tasksOf(production, 'declines'), []);

  // A decline stays with the freelancer after the production manager replaces them (FR-014)
  await call(`/api/shows/${engsalen}/freelancers/${freelancers.b.id}`, { method: 'DELETE' });
  const show = (await staffing()).shows.find((s) => s.id === engsalen);
  assert.deepEqual(show.formerDeclines.map((d) => [d.name, d.reason]), [[freelancers.b.name, reason]]);
  const history = (await call(`/api/freelancers/${freelancers.b.id}/shows`)).body.items;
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

test('en ny overdragelse kræver ny godkendelse, og freelancerne spørges igen (FR-012)', async () => {
  await release();
  await sendThree();
  const engsalen = await showId('Engsalen');
  await answer(freelancers.a, { showIds: [engsalen], answer: 'accepted' });
  const before = await showOf('Engsalen');

  assert.equal((await myShows(freelancers.a)).find((s) => s.id === engsalen).changes, null);

  // The next round's "send videre" of the same show, moved an hour
  await rows(`UPDATE show SET time_text = '21:00' WHERE id = $1 RETURNING 1`, [engsalen]);
  await staffingRepo.release(getPool(), roundId, [testartist]);
  const show = await showOf('Engsalen');
  assert.deepEqual([show.state, show.members.map((m) => m.state)], ['approve', ['unsent', 'unsent']]);
  // A page fetched before the new hand-over never approves the changed show
  const stale = { shows: [{ id: engsalen, productionAt: before.productionAt }] };
  assert.equal((await call(`/api/artists/${testartist}/staffing/approve`, { method: 'POST', body: stale })).status, 409);
  // The freelancer keeps the show and the answer until asked again
  assert.equal((await myShows(freelancers.a)).find((s) => s.id === engsalen).state, 'accepted');

  await approve([engsalen]);
  await clearMail();
  assert.deepEqual((await send()).body, { freelancers: 2, shows: 1, removed: 0 });
  const sent = await mails();
  assert.equal(sent.length, 2);
  // Asked again, the freelancer is told it changed and what, in the mail and on their pages
  const mailA = sent.find((m) => to(m)[0] === freelancers.a.email);
  assert.match(mailA.Subject, /^Ændrede shows: /);
  assert.match(mailA.Text, /gælder dit tidligere svar på det ikke længere[\s\S]*- ÆNDRET TID: [^\n]*Engsalen[^\n]*\n {2}Tidspunkt: .+ → 21:00/);
  assert.doesNotMatch(mailA.Text, /NY DATO:/);
  const mine = (await myShows(freelancers.a)).find((s) => s.id === engsalen);
  assert.deepEqual([mine.state, mine.changes.map((c) => [c.field, c.label, c.to])], ['awaiting', [['time_text', 'Tidspunkt', '21:00']]]);
  assert.deepEqual(mine.tags, [{ key: 'time', label: 'Ændret tid' }]);
});

test('afvisninger for to artister i ét svar giver én mail til hver artists produktionsansvarlige', async () => {
  const anden = await artistId('Anden Artist');
  const otherProduction = await createEmployee();
  await setProduction(testartist, production);
  await setProduction(anden, otherProduction);
  await call('/api/show-changes/approve', { method: 'POST', body: { stage: 'agent', artistId: anden } });
  await release();
  await release(anden);
  const [engsalen, kornhuset, strandhallen] = [await showId('Engsalen'), await showId('Kornhuset'), await showId('Strandhallen')];
  await approve([engsalen, kornhuset]);
  await approve([strandhallen], anden);
  await send();
  await send(undefined, anden);
  await clearMail();

  await answer(freelancers.a, { showIds: [engsalen, kornhuset, strandhallen], answer: 'declined', reason: 'Turné i udlandet' });
  const sent = await mails();
  assert.deepEqual(sent.map(to).sort(), [[otherProduction.email], [production.email]].sort());
  const mine = sent.find((m) => to(m)[0] === production.email);
  assert.match(mine.Text, /Engsalen[\s\S]*Kornhuset/);
  assert.doesNotMatch(mine.Text, /Strandhallen/);
});

test('en spurgt freelancer, der fjernes, får besked med næste mail; tilføjes igen, spørges freelanceren i stedet (FR-020)', async () => {
  await setProduction(testartist, production);
  await release();
  await sendThree();
  const [engsalen, kornhuset] = [await showId('Engsalen'), await showId('Kornhuset')];

  await call(`/api/shows/${kornhuset}/freelancers/${freelancers.a.id}`, { method: 'DELETE' });
  const show = await showOf('Kornhuset');
  assert.deepEqual([show.state, show.removals.map((r) => r.name)], ['send', [freelancers.a.name]]);
  assert.equal((await tasksOf(production, 'staffing'))[0].counts.shows, 6);
  assert.ok(!(await myShows(freelancers.a)).some((s) => s.id === kornhuset));

  // Back before the mail: no removal, a new question
  await call(`/api/shows/${engsalen}/freelancers/${freelancers.b.id}`, { method: 'DELETE' });
  await call(`/api/shows/${engsalen}/freelancers`, { method: 'POST', body: { freelancerId: freelancers.b.id, relation: 'Trommeslager' } });
  const back = await showOf('Engsalen');
  assert.deepEqual([back.removals, back.members.find((m) => m.freelancerId === freelancers.b.id).state], [[], 'unsent']);

  await clearMail();
  assert.deepEqual((await send()).body, { freelancers: 2, shows: 1, removed: 1 });
  const mailA = (await mails()).find((m) => to(m)[0] === freelancers.a.email);
  assert.equal(mailA.Subject, 'Ændring: Testartist');
  assert.match(mailA.Text, /ikke længere med på[\s\S]*Kornhuset/);
  assert.deepEqual((await showOf('Kornhuset')).removals, []);
  assert.equal((await send()).status, 409);
});

test('"Set" rammer kun den viste afvisning, ikke en ny af samme show (analyse H1)', async () => {
  await release();
  await sendThree();
  const engsalen = await showId('Engsalen');
  await answer(freelancers.b, { showIds: [engsalen], answer: 'declined', reason: 'Syg' });
  const [shown] = (await staffing()).declines;
  await answer(freelancers.b, { showIds: [engsalen], answer: 'declined', reason: 'Stadig syg' });

  assert.deepEqual((await seen([{ showId: engsalen, freelancerId: freelancers.b.id, answeredAt: shown.answeredAt }])).body, { seen: 0 });
  const [fresh] = (await staffing()).declines;
  assert.equal(fresh.reason, 'Stadig syg');
  assert.deepEqual((await seen([{ showId: engsalen, freelancerId: freelancers.b.id, answeredAt: fresh.answeredAt }])).body, { seen: 1 });
});

test('det samme svar på det samme spørgsmål igen er intet nyt svar og giver ingen ny afvisningsmail', async () => {
  await setProduction(testartist, production);
  await release();
  await sendThree();
  const [engsalen, kornhuset] = [await showId('Engsalen'), await showId('Kornhuset')];
  await answer(freelancers.b, { showIds: [engsalen], answer: 'declined', reason: 'Syg' });
  const [shown] = (await staffing()).declines;
  await seen([{ showId: engsalen, freelancerId: freelancers.b.id, answeredAt: shown.answeredAt }]);
  await clearMail();

  // As the mail's link sends an earlier answer again, next to a new one
  assert.equal((await answer(freelancers.b, { showIds: [engsalen, kornhuset], answer: 'declined', reason: 'Syg' })).status, 200);
  const declines = (await staffing()).declines;
  assert.deepEqual(declines.map((d) => d.venue), ['Kornhuset']);
  const sent = await mails();
  assert.equal(sent.length, 1);
  assert.doesNotMatch(sent[0].Text, /Engsalen/);
  assert.equal((await myShows(freelancers.b)).find((s) => s.id === engsalen).answeredAt, shown.answeredAt);
});

test('en afvisning åbner bemandingen igen, indtil freelanceren er skiftet, og showet viser svarene (FR-015, FR-025, FR-026)', async () => {
  await setProduction(testartist, production);
  await release();
  await sendThree();
  const engsalen = await showId('Engsalen');
  assert.equal((await tasksOf(production, 'staffing'))[0].counts.shows, 5);

  await answer(freelancers.a, { showIds: [engsalen], answer: 'accepted' });
  await answer(freelancers.b, { showIds: [engsalen], answer: 'declined', reason: 'Bryllup' });
  assert.equal((await showOf('Engsalen')).state, 'replace');
  assert.equal((await tasksOf(production, 'staffing'))[0].counts.shows, 6);

  // The show page shows who said yes and no, and what was sent
  const { body: detail } = await call(`/api/shows/${engsalen}`);
  assert.equal(detail.staffing.state, 'replace');
  assert.deepEqual(detail.staffing.members.map((m) => [m.name, m.state, m.reason]), [
    [freelancers.a.name, 'accepted', null],
    [freelancers.b.name, 'declined', 'Bryllup'],
  ]);
  assert.deepEqual(detail.staffing.approvedBy, { id: employee.id, name: employee.name });

  // Swapped in one step; the freelancer who declined gets no removal, and the new one counts as "Kan" at once (FR-027)
  const swap = (from, to, relation) => call(`/api/shows/${engsalen}/freelancers/${from.id}`, { method: 'PUT', body: { freelancerId: to.id, relation } });
  assert.equal((await swap(freelancers.b, freelancers.a, 'Trommeslager')).status, 409);
  assert.equal((await swap(freelancers.c, freelancers.a, 'Trommeslager')).status, 404);
  const swapped = await swap(freelancers.b, freelancers.c, 'Trommeslager');
  assert.deepEqual([swapped.status, swapped.body.name, swapped.body.relation], [200, freelancers.c.name, 'Trommeslager']);
  const show = await showOf('Engsalen');
  assert.deepEqual([show.state, show.removals, show.members.map((m) => [m.name, m.state, m.answeredBy?.id])], [
    'sent', [], [[freelancers.a.name, 'accepted', undefined], [freelancers.c.name, 'accepted', employee.id]],
  ]);
  assert.equal((await myShows(freelancers.c)).find((s) => s.id === engsalen).state, 'accepted');
  assert.equal(show.formerDeclines[0].reason, 'Bryllup');

  // A swap of someone who did not decline is a removal like any other
  await swap(freelancers.a, freelancers.b, 'Bassist');
  assert.deepEqual((await showOf('Engsalen')).removals.map((r) => r.name), [freelancers.a.name]);
  assert.equal(await events('show_freelancer_replaced', employee.id), 2);
});

test('show-kortet har showets øvrige felter (FR-024)', async () => {
  await release();
  const show = await showOf('Engsalen');
  assert.deepEqual([show.setLength, show.stage, show.setupText, show.systemoneStatus], ['90 min', 'Store sal', 'Fuldt band', 'Bekræftet']);
});

test('den produktionsansvarlige kan registrere "Kan" for en freelancer uden at spørge (FR-027)', async () => {
  await release();
  const lysgaarden = await showId('Lysgården');
  const accept = (show, freelancer) => call(`/api/shows/${show}/freelancers/${freelancer.id}/accept`, { method: 'POST' });
  assert.equal((await accept(lysgaarden, freelancers.b)).status, 404);
  assert.equal((await accept(lysgaarden, freelancers.a)).status, 204);

  // Not asked before, so no question goes out for it, and the freelancer sees the show as "Kan"
  const member = (await showOf('Lysgården')).members[0];
  assert.deepEqual([member.state, member.answeredBy], ['accepted', { id: employee.id, name: employee.name }]);
  assert.equal((await myShows(freelancers.a)).find((s) => s.id === lysgaarden).state, 'accepted');
  await approve([lysgaarden]);
  assert.equal((await send()).status, 409);
});

test('mailens link svarer uden login, kun på mailens shows, og er brugt, når svaret er registreret (FR-028)', async () => {
  await setProduction(testartist, production);
  await release();
  await sendThree();
  const sent = await mails();
  const tokenOf = (freelancer) => /\/svar\/([A-Za-z0-9_-]{43})/.exec(sent.find((m) => to(m)[0] === freelancer.email).Text)[1];
  const tokenB = tokenOf(freelancers.b);
  const [engsalen, kornhuset, kulturkajen] = [await showId('Engsalen'), await showId('Kornhuset'), await showId('Kulturkajen')];
  const anon = api(app.baseUrl);
  const answerLink = (token, body) => anon(`/api/answer-links/${token}/answers`, { method: 'POST', body });

  const { status, body: link } = await anon(`/api/answer-links/${tokenB}`);
  assert.deepEqual([status, link.name, link.shows.map((s) => s.venue)], [200, freelancers.b.name, ['Engsalen', 'Kornhuset']]);
  assert.ok(link.shows.every((s) => !('fee' in s)));

  // Only the mail's shows, and a decline needs its reason
  assert.equal((await answerLink(tokenB, { accepted: [kulturkajen] })).status, 404);
  assert.equal((await answerLink(tokenB, { declined: [kornhuset] })).status, 400);
  assert.equal((await answerLink(tokenB, { accepted: [engsalen], declined: [engsalen], reason: 'x' })).status, 400);

  await clearMail();
  const res = await answerLink(tokenB, { accepted: [engsalen], declined: [kornhuset], reason: 'Syg' });
  assert.deepEqual([res.status, res.body], [200, { answered: 2 }]);
  assert.deepEqual((await myShows(freelancers.b)).map((s) => s.state), ['accepted', 'declined']);
  assert.deepEqual((await mails()).map(to), [[production.email]]);

  // Used once the answer is registered
  assert.equal((await anon(`/api/answer-links/${tokenB}`)).status, 410);
  assert.equal((await answerLink(tokenB, { accepted: [kornhuset] })).status, 410);
  assert.equal((await anon(`/api/answer-links/${'x'.repeat(43)}`)).status, 404);
  assert.equal((await anon('/api/answer-links/kort')).status, 400);
});

test('et svar registreret uden om linket afslutter det også, så et gammelt link aldrig overskriver det (FR-028)', async () => {
  await release();
  await sendThree();
  const sent = await mails();
  const tokenOf = (freelancer) => /\/svar\/([A-Za-z0-9_-]{43})/.exec(sent.find((m) => to(m)[0] === freelancer.email).Text)[1];
  const engsalen = await showId('Engsalen');
  const anon = api(app.baseUrl);

  // The freelancer answers on "Mine shows", and an employee registers "Kan" for another after a call
  await answer(freelancers.a, { showIds: [engsalen], answer: 'accepted' });
  await call(`/api/shows/${engsalen}/freelancers/${freelancers.b.id}/accept`, { method: 'POST' });
  const links = await Promise.all([freelancers.a, freelancers.b].map(async (f) => (await anon(`/api/answer-links/${tokenOf(f)}`)).status));
  assert.deepEqual(links, [410, 410]);
});

test('en ny mail erstatter freelancerens gamle link, og det nye samler alt ubesvaret på tværs af artister (FR-028)', async () => {
  const anden = await artistId('Anden Artist');
  await call('/api/show-changes/approve', { method: 'POST', body: { stage: 'agent', artistId: anden } });
  await release();
  await release(anden);
  const [engsalen, strandhallen] = [await showId('Engsalen'), await showId('Strandhallen')];
  const tokenFor = async (freelancer) => /\/svar\/([A-Za-z0-9_-]{43})/.exec((await mails()).find((m) => to(m)[0] === freelancer.email).Text)[1];
  const anon = api(app.baseUrl);

  await approve([engsalen]);
  await clearMail();
  await send();
  const first = await tokenFor(freelancers.a);

  await approve([strandhallen], anden);
  await clearMail();
  await send(undefined, anden);
  const second = await tokenFor(freelancers.a);

  const old = await anon(`/api/answer-links/${first}`);
  assert.deepEqual([old.status, old.body.error.message], [410, 'Du har fået en nyere mail. Brug linket i den; det samler alle dine shows.']);
  const { body: link } = await anon(`/api/answer-links/${second}`);
  assert.deepEqual(link.shows.map((s) => [s.artist.name, s.venue]), [['Testartist', 'Engsalen'], ['Anden Artist', 'Strandhallen']]);

  const res = await anon(`/api/answer-links/${second}/answers`, { method: 'POST', body: { accepted: [engsalen, strandhallen] } });
  assert.equal(res.status, 200);
  assert.deepEqual((await myShows(freelancers.a)).map((s) => s.state), ['accepted', 'accepted']);
});

test('bemandingen viser, hvordan et show afviger fra setuppet, og om det er ændret manuelt (FR-030)', async () => {
  await release();
  await addToSetup('Testartist - Band', freelancers.c, 'Guitarist');
  const engsalen = await showOf('Engsalen');
  assert.deepEqual([engsalen.freelancersDiff.added.map((m) => m.name), engsalen.freelancersDiff.removed, engsalen.freelancersEditedAt], [[freelancers.c.name], [], null]);

  // A hand-made change is marked, so the page offers the update only as an overrule
  await call(`/api/shows/${engsalen.id}/freelancers/${freelancers.b.id}`, { method: 'DELETE' });
  const edited = await showOf('Engsalen');
  assert.deepEqual([edited.freelancersEditedBy, edited.freelancersDiff.added.map((m) => m.name).sort()], [
    { id: employee.id, name: employee.name },
    [freelancers.b.name, freelancers.c.name].sort(),
  ]);
  assert.deepEqual((await call(`/api/shows/${engsalen.id}/freelancers/sync`, { method: 'POST' })).body, { added: 2, removed: 0 });
  assert.deepEqual([(await showOf('Engsalen')).freelancersEditedAt, (await showOf('Engsalen')).freelancersDiff.added], [null, []]);
});
