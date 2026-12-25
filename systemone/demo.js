import express from 'express';
import { LABELS } from './shows.js';
import { createSimulation } from './simulate.js';

// What the demo page uses. It has no key and no login: anyone who can reach the port can change every show. That is
// only acceptable because this is a local fake with test data; never copy it to anything real.
export function demoRouter(store, log) {
  const router = express.Router();
  const simulate = createSimulation(store);
  router.use(express.json());

  router.get('/state', (req, res) => res.json({ labels: LABELS, shows: store.list(), log: log.entries }));
  router.post('/shows', (req, res) => res.status(201).json(store.create(req.body)));
  router.patch('/shows/:id', (req, res) => res.json(store.update(req.params.id, req.body)));
  router.delete('/shows/:id', (req, res) => {
    store.remove(req.params.id);
    res.status(204).end();
  });
  router.post('/simulate', (req, res) => res.json({ changes: simulate() }));
  return router;
}
