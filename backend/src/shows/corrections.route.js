import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as corrections from './corrections.service.js';

export const correctionsRouter = Router();

correctionsRouter.post('/api/shows/:id/corrections', requireInternal, async (req, res) => {
  res.status(201).json(await corrections.create(Number(req.params.id), req.body, req.user.id));
});

correctionsRouter.get('/api/corrections', requireInternal, async (req, res) => {
  res.json(await corrections.list());
});

correctionsRouter.post('/api/corrections/done', requireInternal, async (req, res) => {
  res.json(await corrections.done(req.body.ids, req.user.id));
});

correctionsRouter.post('/api/corrections/:id/reject', requireInternal, async (req, res) => {
  await corrections.reject(Number(req.params.id), req.body.reason, req.user.id);
  res.status(204).end();
});
