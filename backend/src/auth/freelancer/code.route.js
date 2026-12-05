import { Router } from 'express';
import { startSession } from '../../http/session.js';
import { requestCode, verifyCode } from './code.service.js';

export const freelancerCodeRouter = Router();

// Answers before any lookup, so neither response nor timing reveals whether the mail exists (FR-011)
freelancerCodeRouter.post('/api/auth/freelancer/code', (req, res) => {
  res.status(202).end();
  // Only the error code is logged: SMTP messages can contain the recipient's mail
  requestCode(req.body.email).catch((err) =>
    console.error('login code request failed:', err.code ?? err.name),
  );
});

freelancerCodeRouter.post('/api/auth/freelancer/verify', async (req, res) => {
  await startSession(res, await verifyCode(req.body.email, req.body.code));
  res.status(204).end();
});
