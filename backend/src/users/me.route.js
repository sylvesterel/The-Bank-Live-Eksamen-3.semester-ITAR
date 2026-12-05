import { Router } from 'express';
import { me } from './me.service.js';

export const meRouter = Router();

meRouter.get('/api/me', async (req, res) => {
  res.json(await me(req.user.id));
});
