import { createHash, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { showInLog } from './log.js';
import { ApiError, diff } from './shows.js';

const sha256 = (text) => createHash('sha256').update(text).digest();

// Compared as hashes, so neither the time nor the length tells anything about the key
function requireKey(apiKey) {
  const expected = sha256(`Bearer ${apiKey}`);
  return (req, res, next) =>
    next(timingSafeEqual(sha256(req.get('Authorization') ?? ''), expected) ? undefined : new ApiError(401, 'Nøglen er forkert'));
}

// What another company's system may call. Only Back Office has the key, so the log calls every caller that.
export function apiRouter(store, log, apiKey) {
  const router = express.Router();
  const logCall = (req, status, fields) => log.add({ kind: 'api', method: req.method, path: req.path, status, ...fields });

  router.use(requireKey(apiKey), express.json());

  router.get('/shows', (req, res) => {
    const shows = store.list();
    logCall(req, 200, { count: shows.length });
    res.json({ shows });
  });
  router.get('/shows/:id', (req, res) => {
    const show = store.get(req.params.id);
    logCall(req, 200, { show: showInLog(show) });
    res.json(show);
  });
  router.post('/shows', (req, res) => {
    const show = store.create(req.body);
    logCall(req, 201, { show: showInLog(show) });
    res.status(201).json(show);
  });
  router.patch('/shows/:id', (req, res) => {
    const before = store.get(req.params.id);
    const show = store.update(before.id, req.body);
    logCall(req, 200, { show: showInLog(show), changes: diff(before, show) });
    res.json(show);
  });
  router.delete('/shows/:id', (req, res) => {
    const show = store.get(req.params.id);
    store.remove(show.id);
    logCall(req, 204, { show: showInLog(show) });
    res.status(204).end();
  });

  router.use((req, res, next) => next(new ApiError(404, 'Findes ikke')));
  router.use((err, req, res, next) => {
    logCall(req, err.status ?? 500, { error: err instanceof ApiError ? err.message : 'Ugyldigt kald' });
    next(err);
  });
  return router;
}
