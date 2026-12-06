import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { query } from '../src/db/pool.js';
import { api, closeActiveRound, createEmployee, resetDb, sessionFor, startTestApp } from './helpers.js';

let app;
let csv;
let asEmployee;

before(async () => {
  app = await startTestApp();
  csv = await readFile(new URL('./fixtures/shows.csv', import.meta.url), 'utf8');
});
after(() => app.close());
beforeEach(async () => {
  await resetDb();
  asEmployee = api(app.baseUrl, await sessionFor((await createEmployee()).id));
  await importFile(csv);
  await query('UPDATE show_change SET coordinator_approved_at = now(), sent_to_agent_at = now()');
});

async function importFile(body) {
  await closeActiveRound();
  const { body: plan } = await asEmployee('/api/show-imports/preview', { method: 'POST', body, type: 'text/csv' });
  const res = await asEmployee(`/api/show-imports/apply?token=${plan.token}`, { method: 'POST', body, type: 'text/csv' });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return { plan, summary: res.body.summary };
}

// The dates are a pair: an agent's end date that the import's new start date passes cannot stand,
// so it is SystemOne moving on, as with a third value
test('en agentrettet slutdato før importens nye startdato bliver en almindelig ændring', async () => {
  const [{ id }] = (await query("SELECT id FROM show WHERE venue = 'Skovbrynet Festival'")).rows;
  const corrected = await asEmployee(`/api/shows/${id}/corrections`, {
    method: 'POST',
    body: { field: 'end_date', value: '05.07.2030', checkup: true },
  });
  assert.equal(corrected.status, 201, JSON.stringify(corrected.body));

  const { plan, summary } = await importFile(csv.replace(';05.07.2030;07.07.2030;', ';06.07.2030;07.07.2030;'));
  const fields = (changes) => changes.changed.flatMap((c) => c.fields.map((f) => [f.field, f.from, f.to]));
  assert.deepEqual(fields(plan.changes), [
    ['start_date', '05.07.2030', '06.07.2030'],
    ['end_date', '05.07.2030', '07.07.2030'],
  ]);
  assert.equal(summary.changed, 1);
  const [show] = (await query('SELECT start_date::text, end_date::text FROM show WHERE id = $1', [id])).rows;
  assert.deepEqual(show, { start_date: '2030-07-06', end_date: '2030-07-07' });
  const [c] = (await query('SELECT systemone_value, applied_at, resolution FROM correction WHERE show_id = $1', [id])).rows;
  assert.deepEqual(c, { systemone_value: '2030-07-07', applied_at: null, resolution: null });
});
