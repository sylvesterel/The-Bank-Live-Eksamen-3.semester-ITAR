import { Router } from 'express';
import { requireAdmin, requireInternal } from '../http/authorize.js';
import * as settings from './settings.service.js';

export const settingsRouter = Router();

settingsRouter.get('/api/settings', requireInternal, async (req, res) => {
  res.json(await settings.get());
});

settingsRouter.put('/api/settings', requireAdmin, async (req, res) => {
  await settings.setCoordinator(req.user.id, req.body.responsibleCoordinatorUserId);
  res.status(204).end();
});
