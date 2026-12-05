import { Router } from 'express';
import { requireInternal } from '../../http/authorize.js';
import { applyImport } from './applyImport.js';
import { previewImport } from './planImport.js';

export const importRouter = Router();

importRouter.post('/api/artist-imports/preview', requireInternal, async (req, res) => {
  res.json(await previewImport(req.body));
});

importRouter.post('/api/artist-imports/apply', requireInternal, async (req, res) => {
  res.json(await applyImport(req.body, req.query.token, req.user.id));
});
