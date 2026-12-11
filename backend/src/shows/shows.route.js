import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import { pageQuery } from '../http/pageQuery.js';
import * as freelancers from './freelancers.service.js';
import * as shows from './shows.service.js';

export const showsRouter = Router();

// Express 5 leaves query values as strings; the validator has already checked the pattern
showsRouter.get('/api/shows', requireInternal, async (req, res) => {
  const { artistId, freelancersEdited, pending, period, from, to, q } = req.query;
  res.json(await shows.list({
    artistId: artistId ? Number(artistId) : null, freelancersEdited: freelancersEdited === 'true', pending: pending === 'true', period, from, to, q, ...pageQuery(req.query),
  }));
});

showsRouter.get('/api/shows/:id', requireInternal, async (req, res) => {
  res.json(await shows.detail(Number(req.params.id)));
});

showsRouter.delete('/api/shows/:id/send-exclusion', requireInternal, async (req, res) => {
  await shows.includeInRound(Number(req.params.id), req.user.id);
  res.status(204).end();
});

showsRouter.get('/api/freelancers/:id/shows', requireInternal, async (req, res) => {
  res.json(await shows.listForFreelancer(Number(req.params.id), { period: req.query.period, ...pageQuery(req.query) }));
});

showsRouter.post('/api/shows/:id/freelancers/sync', requireInternal, async (req, res) => {
  res.json(await freelancers.sync(Number(req.params.id), req.user.id));
});

showsRouter.post('/api/shows/:id/freelancers', requireInternal, async (req, res) => {
  res.status(201).json(await freelancers.add(Number(req.params.id), req.body, req.user.id));
});

showsRouter.post('/api/shows/:id/freelancers/:freelancerId/accept', requireInternal, async (req, res) => {
  await freelancers.accept(Number(req.params.id), Number(req.params.freelancerId), req.user.id);
  res.status(204).end();
});

showsRouter.put('/api/shows/:id/freelancers/:freelancerId', requireInternal, async (req, res) => {
  res.json(await freelancers.replace(Number(req.params.id), Number(req.params.freelancerId), req.body, req.user.id));
});

showsRouter.delete('/api/shows/:id/freelancers/:freelancerId', requireInternal, async (req, res) => {
  await freelancers.remove(Number(req.params.id), Number(req.params.freelancerId), req.user.id);
  res.status(204).end();
});
