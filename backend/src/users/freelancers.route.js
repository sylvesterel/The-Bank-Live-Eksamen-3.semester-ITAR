import { Router } from 'express';
import { requireAdmin, requireInternal } from '../http/authorize.js';
import * as freelancers from './freelancers.service.js';

export const freelancersRouter = Router();

freelancersRouter.get('/api/freelancers', requireInternal, async (req, res) => {
  res.json(await freelancers.list());
});

freelancersRouter.post('/api/freelancers', requireInternal, async (req, res) => {
  res.status(201).json(await freelancers.create(req.user.id, req.body));
});

freelancersRouter.patch('/api/freelancers/:id', requireInternal, async (req, res) => {
  res.json(await freelancers.update(req.user.id, Number(req.params.id), req.body));
});

freelancersRouter.delete('/api/freelancers/:id', requireAdmin, async (req, res) => {
  await freelancers.remove(req.user.id, Number(req.params.id));
  res.status(204).end();
});
