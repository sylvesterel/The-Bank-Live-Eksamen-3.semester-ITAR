import { Router } from 'express';
import { requireCoordinator } from '../http/authorize.js';
import { conflict } from '../rounds/rounds.service.js';
import { sync, syncSoon } from './sync.service.js';

export const systemoneRouter = Router();

// Only a doorbell: the body is never read, since the sync fetches the shows itself. Answered when the sync is done, so
// SystemOne tries again after a failure.
systemoneRouter.post('/api/systemone/webhook', async (req, res) => {
  await syncSoon();
  res.status(204).end();
});

systemoneRouter.post('/api/systemone/sync', requireCoordinator, async (req, res) => {
  const result = await sync({ actorUserId: req.user.id });
  if (!result) throw conflict('Automatisk drift er slået fra', []);
  res.json(result);
});
