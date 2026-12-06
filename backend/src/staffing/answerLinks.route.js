import { Router } from 'express';
import * as answerLinks from './answerLinks.service.js';

// No session: the token is the access, and the routes are rate-limited in app.js like the logins
export const answerLinksRouter = Router();

answerLinksRouter.get('/api/answer-links/:token', async (req, res) => {
  res.json(await answerLinks.get(req.params.token));
});

answerLinksRouter.post('/api/answer-links/:token/answers', async (req, res) => {
  res.json(await answerLinks.answer(req.params.token, req.body));
});
