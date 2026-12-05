import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, createEmployee, createFreelancer, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;

before(async () => {
  app = await startTestApp();
});
after(() => app.close());
beforeEach(resetDb);

test('kun administratorer vælger den ansvarlige koordinator, og kun en aktiv medarbejder', async () => {
  const employee = await createEmployee();
  const admin = await createEmployee({ role: 'admin' });
  const asEmployee = api(app.baseUrl, await sessionFor(employee.id));
  const asAdmin = api(app.baseUrl, await sessionFor(admin.id));
  const put = (as, responsibleCoordinatorUserId) => as('/api/settings', { method: 'PUT', body: { responsibleCoordinatorUserId } });
  const changed = async () =>
    (await query(`SELECT count(*)::int AS n FROM security_event e JOIN security_event_type t ON t.id = e.type_id
                  WHERE t.key = 'settings_changed' AND e.actor_user_id = $1`, [admin.id])).rows[0].n;

  assert.equal((await put(asEmployee, employee.id)).status, 403);
  for (const id of [(await createEmployee({ active: false })).id, (await createFreelancer()).id, 999999]) {
    assert.equal((await put(asAdmin, id)).status, 400);
  }
  assert.equal(await changed(), 0);

  assert.equal((await put(asAdmin, employee.id)).status, 204);
  assert.deepEqual((await asEmployee('/api/settings')).body, { responsibleCoordinator: { id: employee.id, name: employee.name } });
  assert.equal((await put(asAdmin, null)).status, 204);
  assert.deepEqual((await asEmployee('/api/settings')).body, { responsibleCoordinator: null });
  assert.equal(await changed(), 2);
});
