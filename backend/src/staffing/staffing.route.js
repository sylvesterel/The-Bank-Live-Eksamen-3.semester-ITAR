import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as staffing from './staffing.service.js';

export const staffingRouter = Router();

staffingRouter.get('/api/staffing', requireInternal, async (req, res) => {
  res.json(await staffing.overview());
});

staffingRouter.get('/api/artists/:id/staffing', requireInternal, async (req, res) => {
  res.json(await staffing.get(Number(req.params.id)));
});

staffingRouter.post('/api/artists/:id/staffing/approve', requireInternal, async (req, res) => {
  res.json(await staffing.approve(Number(req.params.id), req.body.showIds, req.user.id));
});

staffingRouter.post('/api/artists/:id/staffing/send', requireInternal, async (req, res) => {
  res.json(await staffing.send(Number(req.params.id), req.body?.message, req.user.id));
});

staffingRouter.post('/api/artists/:id/staffing/declines/seen', requireInternal, async (req, res) => {
  res.json(await staffing.markSeen(Number(req.params.id), req.body.declines, req.user.id));
});
