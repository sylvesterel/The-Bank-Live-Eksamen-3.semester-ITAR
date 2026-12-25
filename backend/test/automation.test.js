import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { openDue } from '../src/rounds/automatic.service.js';
import { clearMail, latestMail, startTestApp } from './helpers.js';
import { importAt, MONDAY, NEXT_MONDAY, rows, showId, step } from './roundHelpers.js';
import { automaticOffice, startSystemone, until } from './systemoneHelpers.js';

// The automatic round: SystemOne rings, and only the coordinator's, the agents' and the administrators' decisions are left
let app;
let systemone;
let store;
let office;
let as;

const MONDAY_AFTER_NEXT = new Date('2020-01-20T06:00:00Z');

before(async () => {
  systemone = await startSystemone();
  app = await startTestApp();
});
after(async () => {
  systemone.close();
  await app.close();
});
// SystemOne's three shows are new and collected; no round is open
beforeEach(async () => {
  store = systemone.start();
  office = await automaticOffice(app);
  ({ as } = office);
});

const current = () => as.coordinator.current();
const statuses = (round) => round.steps.map((s) => [s.key, s.status]);
const states = (round) => round.artists.map((a) => [a.name, a.state]);
const inProduction = async () => (await rows('SELECT venue FROM show WHERE production_at IS NOT NULL ORDER BY id')).map((r) => r.venue);
const openCorrections = async () => (await as.admin.call('/api/corrections')).body;

// The first round, sent to the agents
async function sentRound() {
  await openDue(MONDAY);
  const { active } = await current();
  assert.equal((await as.coordinator.approve(active)).status, 204);
  return active.id;
}
const roundById = async (id) => (await as.coordinator.call(`/api/rounds/${id}`)).body;

test('hele vejen: webhook, samlede ændringer, runde efter intervallet, én godkendelse, agenter, produktion og lukket', async () => {
  store = systemone.start(undefined, `${app.baseUrl}/api/systemone/webhook`);
  const first = await sentRound();
  for (const id of [office.testartist, office.anden]) await as.agent.approveAgent(id);
  assert.equal((await roundById(first)).outcome, 'done');

  store.update('S1-1', { time: '21.00' });
  const collected = await until(async () => {
    const { automation, active } = await current();
    return automation.waiting.changes && { ...automation, active };
  });
  assert.deepEqual([collected.active, collected.intervalWeeks, collected.problem], [null, 2, null]);
  assert.deepEqual(collected.waiting, { changes: 1, shows: 1, artists: 1, urgent: 0 });
  // The show has its new time at once
  assert.deepEqual(await rows("SELECT time_text FROM show WHERE systemone_id = 'S1-1'"), [{ time_text: '21.00' }]);

  // Two weeks between the rounds, so nothing opens on the Monday in between, and reading the page opens none either
  await openDue(NEXT_MONDAY);
  assert.equal((await current()).active, null);
  await clearMail();
  await openDue(MONDAY_AFTER_NEXT);
  const { active, automation } = await current();
  assert.deepEqual([active.weekStart, active.automatic, automation.nextRoundOn], ['2020-01-20', true, null]);
  assert.deepEqual(statuses(active), [
    ['upload', 'done'], ['send', 'active'], ['checkups', 'locked'], ['agentCorrections', 'locked'], ['production', 'locked'],
  ]);
  assert.deepEqual(active.steps.map((s) => s.auto), [true, false, false, false, true]);
  const mail = await latestMail();
  assert.deepEqual(mail.To.map((t) => t.Address), [office.coordinator.email]);
  assert.match(mail.Text, /1 ændring fra SystemOne på 1 show hos 1 artist/);
  // Only one mail: the round is open, so the timer has nothing to do
  await clearMail();
  await openDue(MONDAY_AFTER_NEXT);
  assert.equal(await latestMail(), null);

  assert.equal((await as.agent.approve(active)).status, 403);
  assert.equal((await as.coordinator.approve(active)).status, 204);
  assert.equal((await latestMail()).To[0].Address, office.agent.email);
  const [sent] = (await current()).followUp;
  assert.deepEqual([states(sent), step(sent, 'send').approvedBy.id], [[['Testartist', 'sent']], office.coordinator.id]);

  assert.equal((await as.agent.approveAgent(office.testartist)).status, 200);
  const done = await roundById(active.id);
  assert.deepEqual([done.outcome, states(done), done.closedBy], ['done', [['Testartist', 'production']], null]);
  assert.ok(done.steps.every((s) => s.status === 'done'));
  assert.deepEqual(await inProduction(), ['Engsalen', 'Kornhuset', 'Strandhallen']);
});

test('en agentrettelse venter på en administrator, skrives i SystemOne og slipper så artisten videre', async () => {
  const roundId = await sentRound();
  const kornhuset = await showId('Kornhuset');
  assert.equal((await as.agent.correct(kornhuset, 'fee', '40.000', true)).status, 201);
  await clearMail();
  await as.agent.approveAgent(office.testartist);
  await as.agent.approveAgent(office.anden);
  assert.deepEqual(states(await roundById(roundId)), [['Anden Artist', 'production'], ['Testartist', 'corrections']]);
  assert.deepEqual(statuses(await roundById(roundId)).at(-2), ['agentCorrections', 'active']);
  assert.deepEqual(await inProduction(), ['Strandhallen']);
  const mail = await latestMail();
  assert.deepEqual(mail.To.map((t) => t.Address), [office.admin.email]);
  assert.match(mail.Text, /\/opgaver\/ret/);

  const task = (await as.admin.tasks()).find((t) => t.type === 'corrections');
  assert.deepEqual([task.assignee.kind, task.mine, task.automatic, task.counts], ['role', true, true, { corrections: 1 }]);
  const outside = (await as.admin.call('/api/corrections?outsideRounds=true')).body;
  assert.equal(outside.length, 1);

  const [{ id }] = await openCorrections();
  assert.equal((await as.agent.done(id)).status, 403);
  assert.equal((await as.coordinator.done(id)).status, 403);
  assert.equal((await as.coordinator.reject(id)).status, 403);
  // Nobody clicks an artist past the administrator either
  const click = (path) => as.coordinator.call(`/api/rounds/${roundId}/${path}`, { method: 'POST', body: { confirm: true } });
  assert.equal((await click(`artists/${office.testartist}/production`)).status, 409);
  assert.equal((await click('steps/production/approve')).status, 409);

  assert.deepEqual((await as.admin.done(id)).body, { done: 1 });
  assert.equal(store.get('S1-2').fee, '40000.00');
  assert.deepEqual(await openCorrections(), []);
  const closed = await roundById(roundId);
  assert.deepEqual([closed.outcome, closed.history.totals.agentCorrections], ['done', 1]);
  assert.deepEqual(await inProduction(), ['Engsalen', 'Kornhuset', 'Strandhallen']);
  // SystemOne has the value now, so its own webhook brings nothing new
  assert.equal((await as.coordinator.sync()).body.upToDate, true);
});

test('en afvist rettelse sender artisten tilbage til agenten, og agentens godkendelse sender den videre', async () => {
  const roundId = await sentRound();
  await as.agent.correct(await showId('Engsalen'), 'time_text', '22.00', true);
  for (const artist of [office.testartist, office.anden]) await as.agent.approveAgent(artist);
  assert.equal(step(await roundById(roundId), 'checkups').status, 'done');

  const [{ id }] = await openCorrections();
  assert.equal((await as.admin.reject(id)).status, 204);
  const back = await roundById(roundId);
  assert.deepEqual([states(back)[1], step(back, 'checkups').status], [['Testartist', 'sent'], 'active']);
  await as.agent.approveAgent(office.testartist);
  assert.equal((await roundById(roundId)).outcome, 'done');
  assert.equal(store.get('S1-1').time, '20.00');
});

test('når SystemOne er nede, forbliver rettelsen åben; er værdien kommet frem, lukker næste hentning den', async () => {
  const roundId = await sentRound();
  await as.agent.correct(await showId('Engsalen'), 'time_text', '22.00', true);
  for (const artist of [office.testartist, office.anden]) await as.agent.approveAgent(artist);
  const [{ id }] = await openCorrections();

  const back = systemone.stop();
  const refused = await as.admin.done(id);
  assert.deepEqual([refused.status, refused.body.error], [502, { code: 'systemone_unavailable', message: 'SystemOne svarer ikke. Prøv igen.' }]);
  assert.equal((await openCorrections()).length, 1);
  assert.equal((await roundById(roundId)).outcome, null);
  back();

  // As when SystemOne got the value and our own commit failed
  store.update('S1-1', { time: '22.00' });
  assert.equal((await as.coordinator.sync()).status, 200);
  assert.deepEqual(await openCorrections(), []);
  assert.equal((await roundById(roundId)).outcome, 'done');

  // Without a link there is nothing to write to
  await openDue(MONDAY_AFTER_NEXT);
  await rows('UPDATE show SET systemone_id = NULL');
  const [unlinked] = await rows(
    `INSERT INTO correction (show_id, field_key, corrected_value) SELECT id, 'city', 'Ikast' FROM show ORDER BY id LIMIT 1 RETURNING id`,
  );
  const missing = await as.admin.done(unlinked.id);
  assert.equal(missing.status, 409);
  assert.match(missing.body.error.message, /ikke knyttet til SystemOne/);
});

test('koordinatoren godkender kun det, siden viste: en ændring imens giver 409', async () => {
  await openDue(MONDAY);
  const { active: seen } = await current();
  store.update('S1-3', { venue: 'Skråen' });
  await as.coordinator.sync();
  const stale = await as.coordinator.approve(seen);
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.message, 'Der er kommet nye ændringer fra SystemOne. Se dem, og godkend igen.');
  assert.deepEqual(await rows('SELECT id FROM show_change WHERE coordinator_approved_at IS NOT NULL'), []);

  const { active } = await current();
  assert.equal(active.id, seen.id);
  assert.equal((await as.coordinator.approve(active)).status, 204);
  assert.equal((await as.coordinator.approve(active)).status, 409);
  assert.deepEqual(await rows('SELECT DISTINCT round_id FROM show_change'), [{ round_id: seen.id }]);
});

test('en ændring, der kommer, mens agenterne har runden, venter på koordinatoren i den næste', async () => {
  const roundId = await sentRound();
  store.update('S1-1', { venue: 'Ny Sal', city: 'Skive' });
  assert.equal((await as.coordinator.sync()).status, 200);
  for (const artist of [office.testartist, office.anden]) await as.agent.approveAgent(artist);
  assert.equal((await roundById(roundId)).outcome, 'done');
  // Production never gets the show with what the coordinator has not approved
  assert.deepEqual(await inProduction(), ['Kornhuset', 'Strandhallen']);
  assert.equal((await current()).automation.waiting.shows, 1);

  await openDue(MONDAY_AFTER_NEXT);
  const { active } = await current();
  assert.deepEqual(states(active), [['Testartist', 'pending']]);
  assert.equal((await as.coordinator.approve(active)).status, 204);
  await as.agent.approveAgent(office.testartist);
  assert.equal((await roundById(active.id)).outcome, 'done');
  assert.deepEqual(await inProduction(), ['Ny Sal', 'Kornhuset', 'Strandhallen']);
});

test('koordinatorens egen rettelse går direkte i SystemOne og kommer tilbage som en del af runden', async () => {
  await openDue(MONDAY);
  const { active: before } = await current();
  const engsalen = await showId('Engsalen');
  assert.equal((await as.agent.correct(engsalen, 'time_text', '20.30')).status, 403);
  assert.equal((await as.coordinator.correct(engsalen, 'end_date', '2030-01-01')).status, 400);
  assert.equal((await as.coordinator.correct(engsalen, 'time_text', '20.30')).status, 204);
  assert.equal(store.get('S1-1').time, '20.30');
  assert.deepEqual(await rows('SELECT time_text FROM show WHERE id = $1', [engsalen]), [{ time_text: '20.30' }]);
  assert.deepEqual(await openCorrections(), []);
  const { active: after } = await current();
  assert.ok(after.changesVersion > before.changesVersion);

  systemone.stop();
  assert.equal((await as.coordinator.correct(engsalen, 'time_text', '21.00')).status, 502);
  assert.deepEqual(await rows('SELECT time_text FROM show WHERE id = $1', [engsalen]), [{ time_text: '20.30' }]);
});

test('en runde uden ændringer lukker sig selv, og en åbnet uden for intervallet kræver noget at godkende', async () => {
  await rows('DELETE FROM show_change');
  await clearMail();
  await openDue(MONDAY);
  const { active, latest } = await current();
  assert.deepEqual([active, latest.outcome, latest.closedBy, step(latest, 'upload').status], [null, 'up_to_date', null, 'done']);
  assert.equal(await latestMail(), null);

  assert.equal((await as.agent.open()).status, 403);
  assert.equal((await as.coordinator.open()).status, 409);
  // Fetched before it opens, so a lost webhook does not matter
  store.update('S1-1', { time: '21.00' });
  const opened = await as.coordinator.open();
  assert.equal(opened.status, 201);
  const { active: now } = await current();
  assert.deepEqual([now.id, now.automatic, states(now)], [opened.body.id, true, [['Testartist', 'pending']]]);
  assert.equal((await as.coordinator.open()).status, 409);

  // Back as it was before anyone approved it: nothing is left to decide
  store.update('S1-1', { time: '20.00' });
  await as.coordinator.sync();
  assert.deepEqual([(await current()).active, (await roundById(now.id)).outcome], [null, 'up_to_date']);
});

test('ingen runde åbner på gamle shows, mens SystemOne er nede', async () => {
  const back = systemone.stop();
  await assert.rejects(openDue(MONDAY), { status: 502 });
  const { active, automation } = await current();
  assert.deepEqual([active, automation.problem], [null, 'SystemOne svarer ikke. Prøv igen.']);
  back();
  await openDue(MONDAY);
  assert.ok((await current()).active);
});

test('manuelle veje er lukket i automatisk drift, og runden får sine syv trin igen, når den slås fra', async () => {
  await openDue(MONDAY);
  const { active } = await current();
  assert.deepEqual((await as.coordinator.tasks()).map((t) => [t.type, t.automatic, t.mine, t.round.activeStep]), [
    ['round', true, true, { key: 'send', label: 'Koordinator godkender', number: 2, of: 5 }],
  ]);
  const post = (path, body) => as.coordinator.call(path, { method: 'POST', body });
  assert.equal((await post('/api/show-changes/approve', { stage: 'coordinator', artistId: office.testartist, showIds: [] })).status, 409);
  assert.equal((await as.coordinator.approveStep(active.id, 'review')).status, 409);
  assert.equal((await as.coordinator.send()).status, 409);
  await assert.rejects(importAt('Venue\n', office.coordinator.id, MONDAY), { status: 409 });

  assert.equal((await as.admin.set({ automatic: false })).status, 204);
  const { active: manual, automation } = await current();
  assert.deepEqual([manual.id, manual.automatic, manual.changesVersion, automation], [active.id, false, null, null]);
  assert.deepEqual(statuses(manual).slice(0, 2), [['upload', 'done'], ['review', 'active']]);
  assert.equal(manual.steps.length, 7);

  // And back: what was approved step by step gives way to the one approval
  await post('/api/show-changes/approve', { stage: 'coordinator', artistId: office.testartist, showIds: [await showId('Engsalen'), await showId('Kornhuset')] });
  await as.admin.set({ automatic: true });
  const { active: again } = await current();
  assert.deepEqual([again.id, again.steps.length, states(again)], [active.id, 5, [['Anden Artist', 'pending'], ['Testartist', 'approved']]]);
  assert.equal((await as.coordinator.approve(again)).status, 204);
  assert.deepEqual(states((await current()).followUp[0]), [['Anden Artist', 'sent'], ['Testartist', 'sent']]);
});
