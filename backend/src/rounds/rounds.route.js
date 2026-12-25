import { Router } from 'express';
import { requireCoordinator, requireInternal } from '../http/authorize.js';
import { pageQuery } from '../http/pageQuery.js';
import * as automatic from './automatic.service.js';
import * as actions from './roundActions.service.js';
import * as rounds from './rounds.service.js';

export const roundsRouter = Router();

roundsRouter.get('/api/rounds/current', requireInternal, async (req, res) => {
  res.json(await rounds.current(new Date()));
});

roundsRouter.get('/api/rounds', requireInternal, async (req, res) => {
  res.json(await rounds.list(pageQuery(req.query)));
});

roundsRouter.post('/api/rounds/open', requireCoordinator, async (req, res) => {
  res.status(201).json(await automatic.open(req.user.id));
});

roundsRouter.post('/api/rounds/:id/approve', requireCoordinator, async (req, res) => {
  await automatic.approve(Number(req.params.id), req.body.changesVersion, req.user.id);
  res.status(204).end();
});

roundsRouter.get('/api/rounds/:id', requireInternal, async (req, res) => {
  res.json(await rounds.byId(Number(req.params.id), new Date()));
});

roundsRouter.post('/api/rounds/:id/artists/:artistId/release', requireInternal, async (req, res) => {
  await actions.releaseArtist(Number(req.params.id), Number(req.params.artistId), req.user.id);
  res.status(204).end();
});

roundsRouter.post('/api/rounds/:id/artists/:artistId/production', requireInternal, async (req, res) => {
  await actions.sendToProduction(Number(req.params.id), Number(req.params.artistId), req.body ?? {}, req.user.id);
  res.status(204).end();
});

roundsRouter.post('/api/rounds/:id/steps/:step/approve', requireInternal, async (req, res) => {
  await actions.approveStep(Number(req.params.id), req.params.step, req.body ?? {}, req.user.id);
  res.status(204).end();
});

roundsRouter.post('/api/rounds/:id/skip', requireInternal, async (req, res) => {
  await actions.skip(Number(req.params.id), req.body ?? {}, req.user.id);
  res.status(204).end();
});
