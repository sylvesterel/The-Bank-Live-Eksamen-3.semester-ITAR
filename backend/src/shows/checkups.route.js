import { Router } from 'express';
import { requireCoordinator, requireInternal } from '../http/authorize.js';
import * as checkups from './checkups.service.js';

export const checkupsRouter = Router();

checkupsRouter.post('/api/agent-checkups/send', requireInternal, async (req, res) => {
  res.json(await checkups.send(req.user.id, req.body ?? {}));
});

checkupsRouter.post('/api/agent-checkups/:artistId/take-over', requireCoordinator, async (req, res) => {
  await checkups.takeOver(req.user.id, Number(req.params.artistId));
  res.status(204).end();
});
