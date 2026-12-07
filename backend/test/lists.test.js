import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { getPool, query } from '../src/db/pool.js';
import * as artists from '../src/repositories/artists.js';
import * as setups from '../src/repositories/setups.js';
import { api, createEmployee, createFreelancer, createShow, resetDb, sessionFor, startTestApp } from './helpers.js';

// 004 FR-006, FR-008-FR-011: lists one page at a time, with periods, free text and the staffing answer filter
let app;
let call;
let asProduction;
let production;
const ids = {};

async function setupFor(artistName, productionUserId = null) {
  const artistId = await artists.findOrCreateByName(getPool(), artistName);
  if (productionUserId) await artists.setProduction(getPool(), artistId, productionUserId);
  const setupId = await setups.insert(getPool(), { artistId, name: 'Band', systemoneName: `${artistName} - Band` });
  return { artistId, setupId };
}

// Asked after the hand-over, so the request counts (staffingRules.js); answered after the request
async function onShow(showId, freelancerId, { asked = false, answer = null } = {}) {
  await query(
    `INSERT INTO show_freelancer (show_id, freelancer_user_id, relation, requested_at)
     VALUES ($1, $2, 'Bassist', CASE WHEN $3 THEN now() END)`,
    [showId, freelancerId, asked],
  );
  if (answer) {
    await query(
      `INSERT INTO show_answer (show_id, freelancer_user_id, answer, reason, answered_at)
       VALUES ($1, $2, $3, CASE WHEN $3 = 'declined' THEN 'Optaget' END, now() + interval '1 second')`,
      [showId, freelancerId, answer],
    );
  }
}

const toProduction = (showId) => query("UPDATE show SET production_at = now() - interval '1 day' WHERE id = $1", [showId]);

before(async () => {
  app = await startTestApp();
  await resetDb();
  production = await createEmployee();
  call = api(app.baseUrl, await sessionFor((await createEmployee()).id));
  asProduction = api(app.baseUrl, await sessionFor(production.id));

  const percent = await setupFor('Ella 100% Live');
  const plain = await setupFor('Ella 100 Live');
  ids.percent = percent.artistId;
  for (const startDate of ['2020-01-01', '2021-01-01', '2030-01-01', '2030-02-01', '2030-03-01']) {
    await createShow({ setupId: percent.setupId, startDate });
  }
  await createShow({ setupId: plain.setupId, startDate: '2030-01-15' });

  ids.anna = (await createFreelancer()).id;
  await query("UPDATE app_user SET name = 'Anna 50% Berg' WHERE id = $1", [ids.anna]);
  await createFreelancer();
  ids.inactive = (await createFreelancer({ active: false })).id;
  const { rows } = await query('SELECT id FROM show WHERE setup_id = $1 ORDER BY start_date', [percent.setupId]);
  for (const { id } of rows) await onShow(id, ids.anna);

  // The answer matrix: one artist of the production manager's, one of nobody's
  const matrix = await setupFor('Matrix', production.id);
  const other = await setupFor('Anden', null);
  ids.matrix = matrix.artistId;
  const [declined, accepted, unsent, beforeProduction, cancelled, past] = await Promise.all(
    ['2030-01-01', '2030-01-02', '2030-01-03', '2030-01-04', '2030-01-05', '2020-01-01'].map(async (startDate) =>
      (await createShow({ setupId: matrix.setupId, startDate, venue: `Hal ${startDate}` })).id),
  );
  Object.assign(ids, { declined, accepted, unsent, beforeProduction });
  await query("UPDATE show SET presence = 'cancelled' WHERE id = $1", [cancelled]);
  for (const id of [declined, accepted, unsent, cancelled, past]) await toProduction(id);
  const [f1, f2] = [(await createFreelancer()).id, (await createFreelancer()).id];
  await onShow(declined, f1, { asked: true, answer: 'declined' });
  await onShow(declined, f2, { asked: true });
  await onShow(accepted, f1, { asked: true, answer: 'accepted' });
  await onShow(unsent, f1);
  // A deactivated freelancer's decline does not count
  await onShow(unsent, ids.inactive, { asked: true, answer: 'declined' });
  await onShow(beforeProduction, f1);
  await onShow(cancelled, f1, { asked: true, answer: 'declined' });
  await onShow(past, f1, { asked: true, answer: 'declined' });
  await createShow({ setupId: other.setupId, startDate: '2030-01-01' });
});
after(() => app.close());

const dates = (body) => body.items.map((s) => s.startDate);

test('shows: perioder, sider med total og fritekst med %', async () => {
  const shows = (params) => call(`/api/shows?artistId=${ids.percent}&${params}`);
  const coming = (await shows('')).body;
  assert.deepEqual([coming.total, dates(coming)], [3, ['2030-01-01', '2030-02-01', '2030-03-01']]);
  assert.deepEqual(dates((await shows('period=past')).body), ['2021-01-01', '2020-01-01']);
  const page = (await shows('period=all&limit=2&offset=1')).body;
  assert.deepEqual([page.total, dates(page)], [5, ['2021-01-01', '2030-01-01']]);

  // % is a character, not a wildcard: "Ella 100 Live" does not match
  const search = async (q) => (await call(`/api/shows?period=all&q=${encodeURIComponent(q)}`)).body;
  assert.deepEqual(new Set((await search('100%')).items.map((s) => s.artistName)), new Set(['Ella 100% Live']));
  assert.equal((await search('ella 100')).total, 6);
  // A browser's URLSearchParams sends a space as +; review K1 found it refused with 400
  assert.equal((await call('/api/shows?period=all&q=ella+100')).body.total, 6);
  assert.equal((await search('_')).total, 0);

  // Review and check-up read only shows with an open change, also a past one, so years of shows never crowd them out
  const [{ id: pendingId }] = (await query('SELECT id FROM show WHERE setup_id = (SELECT setup_id FROM show WHERE id = $1) AND start_date = $2', [coming.items[0].id, '2020-01-01'])).rows;
  const { rows: [{ id: importId }] } = await query('INSERT INTO show_import (imported_by) VALUES ($1) RETURNING id', [production.id]);
  await query("INSERT INTO show_change (show_id, import_id, kind) VALUES ($1, $2, 'new')", [pendingId, importId]);
  assert.deepEqual(dates((await shows('period=all&pending=true')).body), ['2020-01-01']);

  for (const bad of ['limit=0', 'limit=201', 'offset=-1', 'q=', 'period=future', 'pending=yes']) {
    assert.equal((await call(`/api/shows?${bad}`)).status, 400, bad);
  }
});

test('freelancere: søgning, status, sider og én ad gangen', async () => {
  const list = async (params) => (await call(`/api/freelancers?${params}`)).body;
  assert.deepEqual((await list('q=50%25')).items.map((f) => f.id), [ids.anna]);
  assert.deepEqual((await list('status=inactive')).items.map((f) => f.id), [ids.inactive]);
  const all = await list('');
  const first = await list('limit=1&offset=1');
  assert.deepEqual([first.total, first.items], [all.total, [all.items[1]]]);
  assert.equal((await list('status=active')).total, all.total - 1);

  assert.equal((await call(`/api/freelancers/${ids.anna}`)).body.name, 'Anna 50% Berg');
  assert.equal((await call('/api/freelancers/999999')).status, 404);

  const shows = async (params) => (await call(`/api/freelancers/${ids.anna}/shows?${params}`)).body;
  assert.deepEqual(dates(await shows('')), ['2030-01-01', '2030-02-01', '2030-03-01']);
  assert.deepEqual(dates(await shows('period=past')), ['2021-01-01', '2020-01-01']);
  const page = await shows('period=all&limit=1');
  assert.deepEqual([page.total, page.items.length, page.items[0].member.state], [5, 1, 'unsent']);
});

test('artister: q filtrerer på navn og svaret er stadig en liste', async () => {
  const { body } = await call(`/api/artists?q=${encodeURIComponent('100%')}`);
  assert.deepEqual(body.map((a) => a.name), ['Ella 100% Live']);
});

test('svar-matrix: svar-filteret, mine, datoer og shows før produktion', async () => {
  const matrix = async (params, as = call) => (await as(`/api/staffing/shows?${params}`)).body;
  const all = await matrix(`artistId=${ids.matrix}`);
  // Cancelled and past shows are left out; a show not sent to production has no state, and its freelancers are unsent
  assert.deepEqual(all.items.map((s) => s.id), [ids.declined, ids.accepted, ids.unsent, ids.beforeProduction]);
  const before = all.items.at(-1);
  assert.deepEqual([before.productionAt, before.state, before.members.map((m) => m.state)], [null, null, ['unsent']]);
  assert.equal(all.items[0].state, 'approve');
  assert.equal(all.items[0].production.id, production.id);

  const filtered = async (answers) => (await matrix(`artistId=${ids.matrix}&answers=${answers}`)).items.map((s) => s.id);
  assert.deepEqual(await filtered('declined'), [ids.declined]);
  assert.deepEqual(await filtered('missing'), [ids.declined]);
  assert.deepEqual(await filtered('accepted'), [ids.accepted]);
  assert.deepEqual(await filtered('unsent'), [ids.unsent, ids.beforeProduction]);

  const mine = await matrix('mine=true', asProduction);
  assert.deepEqual([mine.total, mine.items.map((s) => s.id)], [4, all.items.map((s) => s.id)]);
  assert.equal((await matrix('mine=true')).total, 0);
  assert.deepEqual((await matrix(`artistId=${ids.matrix}&from=2030-01-02&to=2030-01-03`)).items.map((s) => s.id), [ids.accepted, ids.unsent]);
  assert.equal((await matrix(`artistId=${ids.matrix}&from=2019-01-01`)).total, 5);
  assert.equal((await matrix(`q=${encodeURIComponent('hal 2030-01-02')}`)).total, 1);

  for (const bad of ['answers=maybe', 'from=2030-1-01', 'from=2030-02-30', 'mine=ja']) {
    assert.equal((await call(`/api/staffing/shows?${bad}`)).status, 400, bad);
  }
});

test('bemandingens tal per artist er de samme som før (kun aktive freelancere, kun shows i produktion)', async () => {
  const row = (await call('/api/staffing')).body.find((a) => a.id === ids.matrix);
  assert.deepEqual(row, {
    id: ids.matrix,
    name: 'Matrix',
    production: { id: production.id, name: production.name },
    nextDate: '2030-01-01',
    shows: { approve: 3, send: 0, replace: 0, sent: 0 },
    answers: { unsent: 1, awaiting: 1, accepted: 1, declined: 1, assumed: 0 },
  });
});
