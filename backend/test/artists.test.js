import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { parseSystemoneName } from '../src/artists/systemoneName.js';
import { query } from '../src/db/pool.js';
import { api, createEmployee, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;
let asEmployee;
let asAdmin;

before(async () => {
  app = await startTestApp();
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  asEmployee = api(app.baseUrl, await sessionFor((await createEmployee()).id));
  asAdmin = api(app.baseUrl, await sessionFor((await createEmployee({ role: 'admin' })).id));
});

const person = (email, relation = 'Trommeslager') => ({
  name: 'Anna Andersen',
  email,
  phone: '+45 12345678',
  relation,
});

async function createSetup(systemoneName) {
  const res = await asEmployee('/api/setups', { method: 'POST', body: { systemoneName } });
  assert.equal(res.status, 201);
  return res.body;
}

const addMember = (setupId, body) => asEmployee(`/api/setups/${setupId}/members`, { method: 'POST', body });

test('parseSystemoneName deler ved sidste " - " og afviser ugyldige navne', () => {
  assert.deepEqual(parseSystemoneName(' Ella August - Band '), {
    systemoneName: 'Ella August - Band',
    artistName: 'Ella August',
    setupName: 'Band',
  });
  assert.deepEqual(parseSystemoneName('Jens - Hansen - Band'), {
    systemoneName: 'Jens - Hansen - Band',
    artistName: 'Jens - Hansen',
    setupName: 'Band',
  });
  for (const bad of ['Ella August', ' - Band']) {
    assert.throws(() => parseSystemoneName(bad), { status: 400, message: /Artist - Setup/ });
  }
});

test('POST /api/setups opretter artist og setup, og samme navn igen giver 409', async () => {
  const setup = await createSetup('Ella August - Band');
  assert.equal(setup.artistName, 'Ella August');
  assert.equal(setup.name, 'Band');
  assert.equal(setup.systemoneName, 'Ella August - Band');

  const duo = await createSetup('Ella August - Duo');
  assert.equal(duo.artistId, setup.artistId);

  const again = await asEmployee('/api/setups', {
    method: 'POST',
    body: { systemoneName: 'Ella August - Band' },
  });
  assert.equal(again.status, 409);
  assert.equal((await asEmployee('/api/setups', { method: 'POST', body: { systemoneName: 'Ella August' } })).status, 400);
});

test('tilføjelse genbruger freelancer på mail og afviser medarbejdermail og dubletter', async () => {
  const band = await createSetup('Ella August - Band');
  const duo = await createSetup('Ella August - Duo');

  const first = await addMember(band.id, person('Anna@Example.com'));
  assert.equal(first.status, 201);
  assert.equal(first.body.email, 'anna@example.com');
  assert.equal(first.body.relation, 'Trommeslager');

  const second = await addMember(duo.id, { ...person('anna@example.com', 'Sanger'), name: 'Andet Navn' });
  assert.equal(second.status, 201);
  assert.equal(second.body.freelancerId, first.body.freelancerId);
  assert.equal(second.body.name, 'Anna Andersen');
  const { rows } = await query("SELECT count(*)::int AS n FROM app_user WHERE kind = 'freelancer'");
  assert.equal(rows[0].n, 1);

  const employee = await createEmployee();
  assert.equal((await addMember(band.id, person(employee.email))).status, 409);
  assert.equal((await addMember(band.id, person('anna@example.com'))).status, 409);
  assert.equal((await addMember(999999, person('ny@example.com'))).status, 404);
});

test('relation rettes, og fjernelse bevarer freelanceren', async () => {
  const band = await createSetup('Ella August - Band');
  const { body: member } = await addMember(band.id, person('anna@example.com'));
  const path = `/api/setups/${band.id}/members/${member.freelancerId}`;

  const patched = await asEmployee(path, { method: 'PATCH', body: { relation: 'Bassist' } });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.relation, 'Bassist');

  assert.equal((await asEmployee(path, { method: 'DELETE' })).status, 204);
  assert.equal((await asEmployee(path, { method: 'DELETE' })).status, 404);
  assert.equal((await asEmployee(path, { method: 'PATCH', body: { relation: 'X' } })).status, 404);
  assert.equal((await query('SELECT 1 FROM freelancer WHERE user_id = $1', [member.freelancerId])).rowCount, 1);
});

test('GET /api/artists, /api/artists/:id og /api/freelancers viser setups', async () => {
  const band = await createSetup('Ella August - Band');
  await createSetup('Ella August - Duo');
  const { body: member } = await addMember(band.id, person('anna@example.com'));

  const list = await asEmployee('/api/artists');
  assert.equal(list.status, 200);
  assert.deepEqual(list.body, [
    {
      id: band.artistId,
      name: 'Ella August',
      setups: [
        { id: band.id, name: 'Band', systemoneName: 'Ella August - Band', memberCount: 1 },
        { id: band.id + 1, name: 'Duo', systemoneName: 'Ella August - Duo', memberCount: 0 },
      ],
    },
  ]);

  const detail = await asEmployee(`/api/artists/${band.artistId}`);
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.body.setups[0].members, [member]);
  assert.deepEqual(detail.body.setups[1].members, []);
  assert.equal((await asEmployee('/api/artists/999999')).status, 404);

  const freelancers = await asEmployee('/api/freelancers');
  assert.deepEqual(freelancers.body.items[0].setups, [
    { setupId: band.id, artistId: band.artistId, systemoneName: 'Ella August - Band', relation: 'Trommeslager' },
  ]);
});

test('administrator-sletning af en freelancer fjerner tilknytningerne', async () => {
  const band = await createSetup('Ella August - Band');
  const { body: member } = await addMember(band.id, person('anna@example.com'));
  assert.equal((await asAdmin(`/api/freelancers/${member.freelancerId}`, { method: 'DELETE' })).status, 204);
  assert.equal((await query('SELECT 1 FROM setup_member')).rowCount, 0);
});
