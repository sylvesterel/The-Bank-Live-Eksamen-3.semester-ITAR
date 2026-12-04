import { Router } from 'express';
import { endSession } from '../http/session.js';
import { logout } from './logout.service.js';

export const logoutRouter = Router();

logoutRouter.post('/api/auth/logout', async (req, res) => {
  await logout(req.user.sessionTokenHash, req.user.id);
  endSession(res);
  res.status(204).end();
});
