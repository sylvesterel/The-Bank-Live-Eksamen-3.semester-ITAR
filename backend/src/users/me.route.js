import { Router } from 'express';
import { getPool } from '../db/pool.js';
import * as users from '../repositories/users.js';

export const meRouter = Router();

meRouter.get('/api/me', async (req, res) => {
  res.json(await users.findMe(getPool(), req.user.id));
});
