import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as freelancers from './freelancers.service.js';
import * as shows from './shows.service.js';

export const showsRouter = Router();

// Express 5 leaves query values as strings; the validator has already checked the pattern
showsRouter.get('/api/shows', requireInternal, async (req, res) => {
  res.json(await shows.list(req.query.artistId ? Number(req.query.artistId) : null));
});

showsRouter.get('/api/shows/:id', requireInternal, async (req, res) => {
  res.json(await shows.detail(Number(req.params.id)));
});

showsRouter.get('/api/freelancers/:id/shows', requireInternal, async (req, res) => {
  res.json(await shows.listForFreelancer(Number(req.params.id)));
});

showsRouter.post('/api/shows/:id/freelancers/sync', requireInternal, async (req, res) => {
  res.json(await freelancers.sync(Number(req.params.id), req.user.id));
});
