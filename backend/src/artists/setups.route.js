import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as setups from './setups.service.js';

export const setupsRouter = Router();

const MEMBER = '/api/setups/:id/members/:freelancerId';

setupsRouter.post('/api/setups', requireInternal, async (req, res) => {
  res.status(201).json(await setups.createSetup(req.body.systemoneName));
});

setupsRouter.post('/api/setups/:id/members', requireInternal, async (req, res) => {
  res.status(201).json(await setups.addMember(req.user.id, Number(req.params.id), req.body));
});

setupsRouter.patch(MEMBER, requireInternal, async (req, res) => {
  const { id, freelancerId } = req.params;
  res.json(await setups.updateRelation(Number(id), Number(freelancerId), req.body.relation));
});

setupsRouter.delete(MEMBER, requireInternal, async (req, res) => {
  await setups.removeMember(Number(req.params.id), Number(req.params.freelancerId));
  res.status(204).end();
});
