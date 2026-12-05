import { Router } from 'express';
import { requireInternal } from '../http/authorize.js';
import { listTasks } from './tasks.service.js';

export const tasksRouter = Router();

tasksRouter.get('/api/tasks', requireInternal, async (req, res) => {
  res.json(await listTasks(req.user, new Date()));
});
