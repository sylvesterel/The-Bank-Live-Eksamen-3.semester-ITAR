import { Router } from 'express';
import { getPool } from '../db/pool.js';
import { requireInternal } from '../http/authorize.js';
import { skip } from './mondayTask.js';
import { listTasks } from './tasks.service.js';

export const tasksRouter = Router();

tasksRouter.get('/api/tasks', requireInternal, async (req, res) => {
  res.json(await listTasks(getPool(), req.user, new Date()));
});

tasksRouter.post('/api/tasks/monday/skip', requireInternal, async (req, res) => {
  await skip(getPool(), req.user.id);
  res.status(204).end();
});
