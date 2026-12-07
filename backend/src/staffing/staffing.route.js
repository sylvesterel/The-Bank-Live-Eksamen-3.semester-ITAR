import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import { pageQuery } from '../http/pageQuery.js';
import * as overview from './overview.service.js';
import * as staffing from './staffing.service.js';

export const staffingRouter = Router();

staffingRouter.get('/api/staffing', requireInternal, async (req, res) => {
  res.json(await overview.counts());
});

// The validator has checked the query and coerced mine to a boolean
staffingRouter.get('/api/staffing/shows', requireInternal, async (req, res) => {
  const { mine, artistId, answers, from, to, q } = req.query;
  res.json(await overview.shows({
    productionUserId: mine === true ? req.user.id : null,
    artistId: artistId ? Number(artistId) : null,
    answers, from, to, q, ...pageQuery(req.query),
  }));
});

staffingRouter.get('/api/artists/:id/staffing', requireInternal, async (req, res) => {
  res.json(await staffing.get(Number(req.params.id)));
});

staffingRouter.post('/api/artists/:id/staffing/approve', requireInternal, async (req, res) => {
  res.json(await staffing.approve(Number(req.params.id), req.body.shows, req.user.id));
});

staffingRouter.post('/api/artists/:id/staffing/send', requireInternal, async (req, res) => {
  res.json(await staffing.send(Number(req.params.id), req.body?.message, req.user.id));
});

staffingRouter.post('/api/artists/:id/staffing/declines/seen', requireInternal, async (req, res) => {
  res.json(await staffing.markSeen(Number(req.params.id), req.body.declines, req.user.id));
});
