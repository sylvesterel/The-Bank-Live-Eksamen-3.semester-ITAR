import { Router } from 'express';
import { startSession } from '../../http/session.js';
import { devLogin } from './devLogin.service.js';

export const devLoginRouter = Router();

devLoginRouter.post('/api/auth/dev-login', async (req, res) => {
  await startSession(res, await devLogin(req.body.email));
  res.status(204).end();
});
