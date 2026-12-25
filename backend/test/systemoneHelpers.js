import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { createSystemOne } from '../systemone/app.js';
import { api, createEmployee, resetDb, sessionFor, setAgent, setCoordinator } from './helpers.js';
import { artistId, roundApi } from './roundHelpers.js';

export const SHOWS = [
  { id: 'S1-1', artist: 'Testartist - Band', venue: 'Engsalen', city: 'Herning', startDate: '2030-03-14', time: '20.00', fee: '42500' },
  { id: 'S1-2', artist: 'Testartist - Band', venue: 'Kornhuset', city: 'Vejle', startDate: '2030-04-02', time: '21.30', fee: '38000' },
  { id: 'S1-3', artist: 'Anden Artist - Band', venue: 'Strandhallen', city: 'Aalborg', startDate: '2030-04-10', time: '20.00', fee: '55000' },
];

const down = { app: (req, res) => res.writeHead(503).end() };

// The fake SystemOne on a port of its own, before the app reads its address from the environment. start gives each
// test a fresh one; without a webhookUrl it rings no one.
export async function startSystemone() {
  let current = down;
  const server = createServer((req, res) => current.app(req, res)).listen(0);
  await once(server, 'listening');
  process.env.SYSTEMONE_API_URL = `http://localhost:${server.address().port}/api/v1`;
  const { SYSTEMONE_API_KEY: apiKey, SYSTEMONE_WEBHOOK_SECRET: webhookSecret } = process.env;
  return {
    start(shows = SHOWS, webhookUrl = null) {
      current = createSystemOne({ apiKey, webhookSecret, webhookUrl, shows });
      return current.store;
    },
    // Until the returned function is called
    stop() {
      const before = current;
      current = down;
      return () => (current = before);
    },
    close: () => server.close().closeAllConnections(),
  };
}

// An office with automatic on: everyone who has a part in a round, logged in, and the shows fetched from SystemOne
export async function automaticOffice(app) {
  await resetDb();
  const people = {
    coordinator: await createEmployee(),
    agent: await createEmployee(),
    admin: await createEmployee({ role: 'admin' }),
  };
  await setCoordinator(people.coordinator.id);
  const as = {};
  for (const [name, { id }] of Object.entries(people)) {
    const call = api(app.baseUrl, await sessionFor(id));
    const post = (path, body) => call(path, { method: 'POST', body });
    as[name] = {
      call,
      ...roundApi(call),
      current: async () => (await call('/api/rounds/current')).body,
      tasks: async () => (await call('/api/tasks')).body,
      set: (body) => call('/api/settings', { method: 'PUT', body }),
      open: () => post('/api/rounds/open'),
      approve: ({ id: roundId, changesVersion }) => post(`/api/rounds/${roundId}/approve`, { changesVersion }),
      sync: () => post('/api/systemone/sync'),
      done: (...ids) => post('/api/corrections/done', { ids }),
      reject: (id2) => post(`/api/corrections/${id2}/reject`, { reason: 'Forkert' }),
    };
  }
  assert.equal((await as.admin.set({ automatic: true })).status, 204);
  const artists = { testartist: await artistId('Testartist'), anden: await artistId('Anden Artist') };
  for (const id of Object.values(artists)) await setAgent(id, people.agent.id);
  return { ...people, ...artists, as };
}

// What a webhook starts is done some time after the change in SystemOne
export async function until(read) {
  for (let tries = 0; tries < 100; tries++) {
    const value = await read();
    if (value) return value;
    await sleep(20);
  }
  throw new Error('Det ventede skete ikke');
}
