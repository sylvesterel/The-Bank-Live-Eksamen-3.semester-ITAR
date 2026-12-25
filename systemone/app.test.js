import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { createSystemOne } from './app.js';

const KEY = 'test-key';
const SECRET = 'test-secret';
const SEED = { artist: 'Ella August - Band', venue: 'Posten', startDate: '2030-07-05', time: 'TBC', fee: '17500' };

// The receiver answers with the next of these, then 204
const answers = [];
const received = [];
const receiver = createServer(async (req, res) => {
  const chunks = await Array.fromAsync(req);
  received.push({ body: Buffer.concat(chunks).toString(), signature: req.headers['x-systemone-signature'] });
  res.writeHead(answers.shift() ?? 204).end();
  receiver.emit('received');
});

let server;
let base;
const listen = async (s) => {
  s.listen(0);
  await once(s, 'listening');
  return `http://localhost:${s.address().port}`;
};

before(async () => {
  const webhookUrl = await listen(receiver);
  const { app } = createSystemOne({ apiKey: KEY, webhookUrl, webhookSecret: SECRET, shows: [SEED], retryDelays: [10, 10] });
  server = createServer(app);
  base = await listen(server);
});
after(() => [server, receiver].forEach((s) => s.close().closeAllConnections()));

async function api(method, path, body, key = KEY) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(key && { Authorization: `Bearer ${key}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function receivedCount(count) {
  while (received.length < count) await once(receiver, 'received', { signal: AbortSignal.timeout(2000) });
}

test('kun den rigtige nøgle giver adgang', async () => {
  for (const key of [null, '', 'test-kez', `${KEY}x`]) assert.equal((await api('GET', '/shows', undefined, key)).status, 401);
  const { status, body } = await api('GET', '/shows');
  assert.equal(status, 200);
  assert.equal(body.shows.length, 1);
  const { id, endDate, fee, notes } = body.shows[0];
  assert.deepEqual({ id, endDate, fee, notes }, { id: 'S1-1001', endDate: '2030-07-05', fee: '17500.00', notes: null });
});

test('ugyldige felter afvises, og showet ændres ikke', async () => {
  const bad = [{ id: 'x' }, { ukendt: 'x' }, { startDate: '2030-02-30' }, { startDate: null }, { endDate: '2030-07-04' },
    { fee: 17500 }, { fee: '17.500,00' }, { fee: '-1' }, { artist: 'Ella August' }, [], { time: 'x'.repeat(2001) }];
  for (const body of bad) assert.equal((await api('PATCH', '/shows/S1-1001', body)).status, 400, JSON.stringify(body));
  assert.equal((await api('POST', '/shows', { venue: 'Posten' })).status, 400);
  assert.equal((await api('PATCH', '/shows/S1-9999', { time: '20.00' })).status, 404);
  assert.equal((await api('GET', '/shows/S1-1001')).body.time, 'TBC');
  assert.equal(received.length, 0);
});

test('en ændring sender en signeret webhook og prøver igen med samme indhold, til den er leveret', async () => {
  answers.push(500, 503);
  const { status, body } = await api('PATCH', '/shows/S1-1001', { time: '20.30' });
  assert.equal(status, 200);
  assert.equal(body.time, '20.30');
  await receivedCount(3);
  for (const { body: raw, signature } of received) {
    assert.equal(raw, received[0].body);
    assert.equal(signature, `sha256=${createHmac('sha256', SECRET).update(raw).digest('hex')}`);
  }
  const { event, showId } = JSON.parse(received[0].body);
  assert.deepEqual({ event, showId }, { event: 'show.updated', showId: 'S1-1001' });

  assert.equal((await api('PATCH', '/shows/S1-1001', { time: '20.30' })).status, 200);
  assert.equal((await api('POST', '/shows', { artist: 'Østen - Solo', startDate: '2030-08-01' })).body.id, 'S1-1002');
  assert.equal((await api('DELETE', '/shows/S1-1002')).status, 204);
  await receivedCount(5);
  // The unchanged save in between told nobody
  assert.deepEqual(received.slice(3).map(({ body: raw }) => JSON.parse(raw).event).sort(), ['show.created', 'show.deleted']);
});
