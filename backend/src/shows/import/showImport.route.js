import { Router } from 'express';
import { requireInternal } from '../../http/authorize.js';
import { applyShowImport } from './applyShowImport.js';
import { previewShowImport } from './planShowImport.js';

export const showImportRouter = Router();

showImportRouter.post('/api/show-imports/preview', requireInternal, async (req, res) => {
  res.json(await previewShowImport(req.body));
});

showImportRouter.post('/api/show-imports/apply', requireInternal, async (req, res) => {
  res.json(await applyShowImport(req.body, req.query.token, req.query.matches, req.user.id));
});
