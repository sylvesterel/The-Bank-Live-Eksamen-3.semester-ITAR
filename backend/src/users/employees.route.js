import { Router } from 'express';
import { requireAdmin, requireInternal } from '../http/authorize.js';
import * as employees from './employees.service.js';

export const employeesRouter = Router();

employeesRouter.get('/api/employees', requireAdmin, async (req, res) => {
  res.json(await employees.list());
});

employeesRouter.get('/api/employee-options', requireInternal, async (req, res) => {
  res.json(await employees.options());
});

employeesRouter.post('/api/employees', requireAdmin, async (req, res) => {
  res.status(201).json(await employees.create(req.user.id, req.body));
});

employeesRouter.patch('/api/employees/:id', requireAdmin, async (req, res) => {
  res.json(await employees.update(req.user.id, Number(req.params.id), req.body));
});
