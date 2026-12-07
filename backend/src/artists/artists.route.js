import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as artists from './artists.service.js';

export const artistsRouter = Router();

artistsRouter.get('/api/artists', requireInternal, async (req, res) => {
  res.json(await artists.list(req.query.q));
});

artistsRouter.get('/api/artists/:id', requireInternal, async (req, res) => {
  res.json(await artists.detail(Number(req.params.id)));
});

artistsRouter.post('/api/artists/:id/freelancers/sync', requireInternal, async (req, res) => {
  res.json(await artists.syncFreelancers(Number(req.params.id), req.user.id));
});
