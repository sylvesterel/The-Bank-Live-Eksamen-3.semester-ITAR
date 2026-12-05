import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as agent from './agent.service.js';

export const agentRouter = Router();

agentRouter.put('/api/artists/:id/agent', requireInternal, async (req, res) => {
  await agent.setAgent(req.user.id, Number(req.params.id), req.body.userId);
  res.status(204).end();
});
