import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { api, approveAllArtists, approveArtist, createEmployee, resetDb, sessionFor, setCoordinator, startTestApp } from './helpers.js';
import { artistsBlocker } from '../src/rounds/conditions.js';
import { artistId, events, importAt, MONDAY, NEXT_MONDAY, roundApi, roundsAt, rows, showId, step, TUESDAY } from './roundHelpers.js';

// The six steps of the week's round (FR-032, data-model.md "Trinenes betingelser")
let app;
let csv;
let employee;
let as;
let call;
let roundId;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  employee = await createEmployee();
  call = api(app.baseUrl, await sessionFor(employee.id));
  as = roundApi(call);
  await setCoordinator((await createEmployee()).id);
  await importAt(csv, employee.id, MONDAY);
  roundId = (await roundsAt(MONDAY)).active.id;
});

const round = async () => {
  const { active, followUp, latest } = await roundsAt(MONDAY);
  return [active, ...followUp, latest].find((r) => r?.id === roundId);
};
test('blockers samler artisterne i én kort sætning; navne kun op til tre', () => {
  const named = (n) => Array.from({ length: n }, (_, i) => ({ name: `A${i + 1}` }));
  assert.deepEqual(artistsBlocker([], 'mangler gennemgang'), []);
  assert.deepEqual(artistsBlocker(named(3), 'mangler gennemgang'), ['3 artister mangler gennemgang: A1, A2, A3']);
  assert.deepEqual(artistsBlocker(named(10), 'mangler gennemgang'), ['10 artister mangler gennemgang']);
});

const blockers = (res) => res.body.error.blockers.join(' | ');
const states = async () => (await round()).artists.map((a) => [a.name, a.state]);

async function sendAll() {
  await approveAllArtists(call);
  await as.approveStep(roundId, 'review');
  await as.approveStep(roundId, 'corrections', { confirm: true });
  return (await as.send()).body.artists;
}

test('et trin kræver sin betingelse og det forrige trin, ellers 409 med blockers', async () => {
  let res = await as.approveStep(roundId, 'corrections');
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'conflict');
  assert.match(blockers(res), /Gennemgå ændringer/);

  res = await as.approveStep(roundId, 'review');
  assert.equal(res.status, 409);
  assert.deepEqual(res.body.error.blockers, ['2 artister mangler gennemgang: Anden Artist, Testartist']);
  assert.deepEqual(step(await round(), 'review').canApprove, false);

  await approveAllArtists(call);
  assert.deepEqual(await states(), [['Anden Artist', 'approved'], ['Testartist', 'approved']]);
  assert.equal(step(await round(), 'review').canApprove, true);
  assert.equal((await as.approveStep(roundId, 'review')).status, 204);
  assert.equal((await as.approveStep(roundId, 'review')).status, 409);
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 409);
  assert.equal((await as.approveStep(999999, 'review')).status, 404);
  assert.equal((await as.approveStep(roundId, 'send')).status, 400);

  const review = step(await round(), 'review');
  assert.deepEqual([review.status, review.approvedBy.id], ['done', employee.id]);
  assert.equal(await events('round_step_approved', employee.id), 1);
});

test('trin 3 kræver bekræftelse, når rettelser fortsætter i "Ret i SystemOne", og alle godkendte artister sendes (H1)', async () => {
  await as.correct(await showId('Strandhallen'), 'city', 'Nørresundby');
  const testartist = await artistId('Testartist');
  const anden = await artistId('Anden Artist');
  await approveArtist(call, testartist);
  // Review comes first: an artist with changes to review blocks step 2, also with an open correction
  assert.deepEqual(await states(), [['Anden Artist', 'pending'], ['Testartist', 'approved']]);
  assert.deepEqual((await as.approveStep(roundId, 'review')).body.error.blockers, ['1 artist mangler gennemgang: Anden Artist']);
  await approveArtist(call, anden);
  assert.deepEqual(await states(), [['Anden Artist', 'approved'], ['Testartist', 'approved']]);

  const early = await as.send();
  assert.equal(early.status, 409);
  assert.match(blockers(early), /Ret i SystemOne/);

  assert.equal((await as.approveStep(roundId, 'review')).status, 204);
  // The page asks for exactly what the server will demand, from the step itself
  assert.deepEqual(step(await round(), 'corrections').confirm, ['1 artist har rettelser, der ikke er rettet i SystemOne: Anden Artist']);
  const unconfirmed = await as.approveStep(roundId, 'corrections');
  assert.equal(unconfirmed.status, 409);
  assert.deepEqual(unconfirmed.body.error.blockers, ['1 artist har rettelser, der ikke er rettet i SystemOne: Anden Artist']);
  assert.equal((await as.approveStep(roundId, 'corrections', { confirm: true })).status, 204);

  assert.deepEqual((await as.send()).body.artists.map((a) => a.artistId), [anden, testartist]);
  const sent = await round();
  assert.equal(step(sent, 'send').status, 'done');
  assert.deepEqual(await states(), [['Anden Artist', 'sent'], ['Testartist', 'sent']]);
  assert.equal((await rows('SELECT count(*)::int AS n FROM show_change WHERE round_id = $1', [roundId]))[0].n, 11);
  // The correction is still open, for "Ret i SystemOne"
  assert.deepEqual(await rows('SELECT resolution FROM correction'), [{ resolution: null }]);

  // A round on step 5 does not keep Monday's round from opening; it closes as unresolved (003 FR-023)
  const next = await roundsAt(NEXT_MONDAY);
  assert.equal(next.active.weekStart, '2020-01-13');
  assert.deepEqual([next.followUp, next.latest.id, next.latest.outcome], [[], roundId, 'unresolved']);
});

test('afsendelse uden klare artister godkender trin 4, og trin 5-6 kan godkendes med det samme (L2)', async () => {
  // Every change went out in an earlier round, so the round holds only a coordinator correction
  await rows('UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now()');
  await as.correct(await showId('Strandhallen'), 'city', 'Nørresundby');
  await as.approveStep(roundId, 'review');
  await as.approveStep(roundId, 'corrections', { confirm: true });
  const res = await as.send();
  assert.deepEqual([res.status, res.body.artists], [200, []]);

  const sent = await round();
  assert.deepEqual([step(sent, 'send').status, step(sent, 'checkups').canApprove], ['done', true]);
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 204);
  assert.equal((await as.approveStep(roundId, 'agentCorrections')).status, 204);
  assert.equal((await round()).outcome, null);
  assert.equal((await as.approveStep(roundId, 'production')).status, 204);
  assert.equal((await round()).outcome, 'done');
});

test('runden lukker ikke, før agenterne har godkendt og trin 6 og 7 er godkendt', async () => {
  assert.equal((await sendAll()).length, 2);
  let res = await as.approveStep(roundId, 'checkups');
  assert.equal(res.status, 409);
  assert.match(blockers(res), /Anden Artist.*Testartist/);

  await as.approveAgent(await artistId('Testartist'));
  assert.deepEqual(await states(), [['Anden Artist', 'sent'], ['Testartist', 'checked']]);
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 409);
  await as.approveAgent(await artistId('Anden Artist'));
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 204);
  assert.equal((await round()).outcome, null);
  // Step 5 sends on every checked artist
  assert.deepEqual(await states(), [['Anden Artist', 'ready'], ['Testartist', 'ready']]);
  assert.equal((await as.approveStep(roundId, 'agentCorrections')).status, 204);
  assert.equal((await round()).outcome, null);
  // Step 7 hands every artist to production and closes the round (003 FR-021)
  assert.equal((await as.approveStep(roundId, 'production')).status, 204);
  const done = await round();
  assert.deepEqual([done.outcome, step(done, 'agentCorrections').status, step(done, 'production').status], ['done', 'done', 'done']);
  assert.equal((await as.approveStep(roundId, 'production')).status, 404);

  // The history keeps the closed round with what was sent in it, also after a later import
  await importAt(csv.replace(';21.30;', ';22.00;'), employee.id, TUESDAY);
  const { body: history } = await call('/api/rounds');
  assert.equal(history.total, 2);
  assert.deepEqual(history.items.map((r) => [r.outcome, r.activeStep?.key ?? null, r.sentAt !== null]), [[null, 'review', false], ['done', null, true]]);
  const { body: closed } = await call(`/api/rounds/${roundId}`);
  assert.deepEqual([closed.outcome, closed.artists.map((a) => [a.name, a.state])], ['done', [['Anden Artist', 'production'], ['Testartist', 'production']]]);
  assert.equal((await call('/api/rounds/999999')).status, 404);
});

test('koordinatoren sender en tjekket artist videre uden at vente på de andre agenter', async () => {
  await sendAll();
  const testartist = await artistId('Testartist');
  const release = () => call(`/api/rounds/${roundId}/artists/${testartist}/release`, { method: 'POST' });
  const early = await release();
  assert.equal(early.status, 409);
  assert.deepEqual(early.body.error.blockers, ['1 artist mangler agentens tjek-up: Testartist']);

  await as.approveAgent(testartist);
  assert.equal((await release()).status, 204);
  assert.deepEqual(await states(), [['Anden Artist', 'sent'], ['Testartist', 'ready']]);
  const [released] = (await round()).artists.filter((a) => a.state === 'ready');
  assert.deepEqual(released.releasedBy, { id: employee.id, name: employee.name });
  assert.equal(await events('round_artist_released', employee.id), 1);
  assert.match((await release()).body.error.blockers.join(), /allerede sendt videre/);
  assert.equal((await call(`/api/rounds/${roundId}/artists/999999/release`, { method: 'POST' })).status, 409);
  // Step 5's condition is unchanged: every artist checked
  assert.equal((await as.approveStep(roundId, 'checkups')).status, 409);
});

test('en import efter trin 4 indgår i en ny runde, og en ændret sendt ændring blokerer ikke trin 5 (C2)', async () => {
  await sendAll();
  const kornhuset = await showId('Kornhuset');
  await importAt(csv.replace(';21.30;', ';22.00;'), employee.id, TUESDAY);
  assert.deepEqual(await rows('SELECT round_id, sent_to_agent_at FROM show_change WHERE show_id = $1', [kornhuset]), [
    { round_id: null, sent_to_agent_at: null },
  ]);

  const { active } = await roundsAt(TUESDAY);
  assert.notEqual(active.id, roundId);
  assert.deepEqual(active.artists.map((a) => [a.name, a.state, a.counts.new]), [['Testartist', 'pending', 1]]);

  await as.approveAgent(await artistId('Testartist'));
  await as.approveAgent(await artistId('Anden Artist'));
  assert.equal(step(await round(), 'checkups').canApprove, true);
});

test("en artists tal følger dens tilstand: kun det, der venter på trinet, ikke det godkendte eller sendte", async () => {
  const counts = async () => Object.fromEntries((await round()).artists.map((a) => [a.name, [a.state, a.counts.new, a.counts.corrections]]));
  const testartist = await artistId('Testartist');
  const approved = await Promise.all(['Engsalen', 'Kornhuset', 'Skovbrynet Festival', 'Kulturkajen', 'Lysgården', 'Mølleladen'].map(showId));
  await call('/api/show-changes/approve', { method: 'POST', body: { stage: 'coordinator', artistId: testartist, showIds: approved } });
  await as.correct(await showId('Strandhallen'), 'city', 'Nørresundby');
  assert.deepEqual(await counts(), { 'Anden Artist': ['pending', 3, 1], Testartist: ['pending', 2, 0] });

  await approveAllArtists(call);
  assert.deepEqual(await counts(), { 'Anden Artist': ['approved', 3, 1], Testartist: ['approved', 8, 0] });

  await sendAll();
  await as.approveAgent(await artistId('Anden Artist'));
  await as.correct(await showId('Engsalen'), 'city', 'Ikast', true);
  assert.deepEqual(await counts(), { 'Anden Artist': ['checked', 3, 0], Testartist: ['sent', 8, 1] });
});
