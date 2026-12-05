import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as changes from './changes.service.js';

export const changesRouter = Router();

changesRouter.post('/api/show-changes/approve', requireInternal, async (req, res) => {
  res.json(await changes.approve(req.user.id, req.body));
});
