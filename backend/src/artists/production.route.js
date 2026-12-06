import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import * as production from './production.service.js';

export const productionRouter = Router();

productionRouter.put('/api/artists/:id/production', requireInternal, async (req, res) => {
  await production.setProduction(req.user.id, Number(req.params.id), req.body.userId);
  res.status(204).end();
});
