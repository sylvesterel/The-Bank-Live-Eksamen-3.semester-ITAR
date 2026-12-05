import { Router } from 'express';
import { requireCoordinator, requireInternal } from '../http/authorize.js';
import * as missingShows from './missingShows.service.js';

export const missingShowsRouter = Router();

missingShowsRouter.get('/api/missing-shows', requireInternal, async (req, res) => {
  res.json(await missingShows.list());
});

// The same people who fix SystemOne report what is missing in it
missingShowsRouter.post('/api/missing-shows', requireCoordinator, async (req, res) => {
  res.status(201).json(await missingShows.report(req.body, req.user.id));
});

missingShowsRouter.post('/api/missing-shows/:id/close', requireCoordinator, async (req, res) => {
  await missingShows.close(Number(req.params.id), req.user.id);
  res.status(204).end();
});
