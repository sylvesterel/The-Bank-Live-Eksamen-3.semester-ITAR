import { Router } from 'express';
import { requireCorrector, requireInternal } from '../http/authorize.js';
import * as corrections from './corrections.service.js';

export const correctionsRouter = Router();

correctionsRouter.post('/api/shows/:id/corrections', requireInternal, async (req, res) => {
  const correction = await corrections.create(Number(req.params.id), req.body, req.user);
  // Written straight to SystemOne, so there is no open correction to show
  if (!correction) return res.status(204).end();
  res.status(201).json(correction);
});

correctionsRouter.get('/api/corrections', requireInternal, async (req, res) => {
  res.json(await corrections.list(req.query.outsideRounds === 'true'));
});

correctionsRouter.post('/api/corrections/done', requireCorrector, async (req, res) => {
  res.json(await corrections.done(req.body.ids, req.user.id));
});

correctionsRouter.post('/api/corrections/:id/reject', requireCorrector, async (req, res) => {
  await corrections.reject(Number(req.params.id), req.body.reason, req.user.id);
  res.status(204).end();
});
