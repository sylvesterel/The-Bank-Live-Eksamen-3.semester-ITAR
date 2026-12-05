import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as rounds from './rounds.service.js';

export const roundsRouter = Router();

roundsRouter.get('/api/rounds/current', requireInternal, async (req, res) => {
  res.json(await rounds.current(new Date()));
});

roundsRouter.get('/api/rounds', requireInternal, async (req, res) => {
  res.json(await rounds.list());
});

roundsRouter.get('/api/rounds/:id', requireInternal, async (req, res) => {
  res.json(await rounds.byId(Number(req.params.id), new Date()));
});

roundsRouter.post('/api/rounds/:id/artists/:artistId/release', requireInternal, async (req, res) => {
  await rounds.releaseArtist(Number(req.params.id), Number(req.params.artistId), req.user.id);
  res.status(204).end();
});

roundsRouter.post('/api/rounds/:id/steps/:step/approve', requireInternal, async (req, res) => {
  await rounds.approveStep(Number(req.params.id), req.params.step, req.body ?? {}, req.user.id);
  res.status(204).end();
});

roundsRouter.post('/api/rounds/:id/skip', requireInternal, async (req, res) => {
  await rounds.skip(Number(req.params.id), req.user.id);
  res.status(204).end();
});
