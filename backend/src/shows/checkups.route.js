import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as checkups from './checkups.service.js';

export const checkupsRouter = Router();

checkupsRouter.post('/api/agent-checkups/send', requireInternal, async (req, res) => {
  res.json(await checkups.send(req.user.id));
});
