import { fileURLToPath } from 'node:url';
import express from 'express';
import { apiRouter } from './api.js';
import { demoRouter } from './demo.js';
import { createLog } from './log.js';
import { ApiError } from './shows.js';
import { createStore } from './store.js';
import { createWebhook } from './webhook.js';

const page = fileURLToPath(new URL('./public', import.meta.url));

// eslint-disable-next-line no-unused-vars -- Express spots error handlers by their four arguments
function errorHandler(err, req, res, next) {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  const message = err instanceof ApiError ? err.message : status === 500 ? 'Der skete en fejl' : 'Ugyldigt kald';
  res.status(status).json({ error: { message } });
}

// Stands in for SystemOne, which has no API we can use: a show store with an API and signed webhooks.
// webhookUrl null sends nothing. retryDelays (ms) is there for tests.
export function createSystemOne({ apiKey, webhookUrl, webhookSecret, shows, retryDelays }) {
  if (!apiKey) throw new Error('apiKey mangler');
  if (webhookUrl && !webhookSecret) throw new Error('webhookSecret mangler');
  const log = createLog();
  const store = createStore(shows, createWebhook({ url: webhookUrl, secret: webhookSecret, log, retryDelays }));

  const app = express();
  app.use('/api/v1', apiRouter(store, log, apiKey));
  app.use('/demo', demoRouter(store, log));
  app.use(express.static(page));
  app.use(errorHandler);
  return { app, store };
}
