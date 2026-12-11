import { Router } from 'express';
import { requireCoordinator, requireInternal } from '../http/authorize.js';
import * as missingShows from './missingShows.service.js';

export const missingShowsRouter = Router();

// Express 5 leaves query values as strings; the validator has already checked the pattern
missingShowsRouter.get('/api/missing-shows', requireInternal, async (req, res) => {
  res.json(await missingShows.list({ artistId: req.query.artistId ? Number(req.query.artistId) : null }));
});

// The service checks who may report for the artist
missingShowsRouter.post('/api/missing-shows', requireInternal, async (req, res) => {
  res.status(201).json(await missingShows.report(req.body, req.user));
});

missingShowsRouter.post('/api/missing-shows/:id/close', requireCoordinator, async (req, res) => {
  await missingShows.close(Number(req.params.id), req.user.id);
  res.status(204).end();
});
