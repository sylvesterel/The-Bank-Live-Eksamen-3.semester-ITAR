import { Router } from 'express';
import { requireFreelancer } from '../http/authorize.js';
import * as answers from './answers.service.js';

export const answersRouter = Router();

answersRouter.get('/api/my/shows', requireFreelancer, async (req, res) => {
  res.json(await answers.myShows(req.user.id));
});

answersRouter.post('/api/my/answers', requireFreelancer, async (req, res) => {
  res.json(await answers.answer(req.user.id, req.body));
});
