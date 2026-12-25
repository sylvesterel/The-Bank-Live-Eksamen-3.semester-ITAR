import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import * as OpenApiValidator from 'express-openapi-validator';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { agentRouter } from './artists/agent.route.js';
import { artistsRouter } from './artists/artists.route.js';
import { importRouter } from './artists/import/import.route.js';
import { productionRouter } from './artists/production.route.js';
import { setupsRouter } from './artists/setups.route.js';
import { devLoginRouter } from './auth/employee/devLogin.route.js';
import { freelancerCodeRouter } from './auth/freelancer/code.route.js';
import { logoutRouter } from './auth/logout.route.js';
import { AUTH_IP_LIMIT, AUTH_IP_WINDOW_MIN } from './config/auth.js';
import { query } from './db/pool.js';
import { errorHandler, HttpError, notFoundApi } from './http/errors.js';
import { importBody } from './import/importBody.js';
import { requireAuth } from './http/session.js';
import { changesRouter } from './shows/changes.route.js';
import { checkupsRouter } from './shows/checkups.route.js';
import { settingsRouter } from './settings/settings.route.js';
import { answerLinksRouter } from './staffing/answerLinks.route.js';
import { answersRouter } from './staffing/answers.route.js';
import { staffingRouter } from './staffing/staffing.route.js';
import { correctionsRouter } from './shows/corrections.route.js';
import { missingShowsRouter } from './shows/missingShows.route.js';
import { showImportRouter } from './shows/import/showImport.route.js';
import { showsRouter } from './shows/shows.route.js';
import { roundsRouter } from './rounds/rounds.route.js';
import { signedBody } from './systemone/signature.js';
import { systemoneRouter } from './systemone/systemone.route.js';
import { tasksRouter } from './tasks/tasks.route.js';
import { employeesRouter } from './users/employees.route.js';
import { freelancersRouter } from './users/freelancers.route.js';
import { meRouter } from './users/me.route.js';

const apiSpec = fileURLToPath(new URL('../openapi.yaml', import.meta.url));

export function createApp(config, { authIpLimit = AUTH_IP_LIMIT } = {}) {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use(cors({ origin: config.frontendOrigin, credentials: true }));
  app.use('/api/systemone/webhook', signedBody);
  app.use(express.json({ limit: '10kb' }));

  // ponytail: in-memory store, skift til delt store ved flere instanser
  const limiter = (options) =>
    rateLimit({
      windowMs: AUTH_IP_WINDOW_MIN * 60_000,
      limit: authIpLimit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (req, res, next) =>
        next(new HttpError(429, 'too_many_requests', 'For mange forsøg. Prøv igen senere.')),
      ...options,
    });
  // Only failures count: brute force is failures, and colleagues behind one office IP
  // must not lock each other out by logging in successfully.
  app.use(['/api/auth/dev-login', '/api/auth/freelancer/verify'], limiter({ skipSuccessfulRequests: true }));
  // Code requests always answer 202, so every call counts; this caps mail sending per IP.
  app.use('/api/auth/freelancer/code', limiter());
  // A guessed token fails like a wrong login code; answering through a link is one success per mail
  app.use('/api/answer-links', limiter({ skipSuccessfulRequests: true }));

  // Before the validator, so anonymous calls get 401 instead of 400 with schema details
  app.use(
    ['/api/me', '/api/auth/logout', '/api/employees', '/api/freelancers', '/api/artists', '/api/setups', '/api/shows', '/api/show-changes', '/api/corrections', '/api/tasks', '/api/employee-options', '/api/agent-checkups', '/api/settings', '/api/rounds', '/api/missing-shows', '/api/my', '/api/staffing', '/api/systemone/sync'],
    requireAuth,
  );
  app.use(['/api/artist-imports', '/api/show-imports'], requireAuth, importBody);

  app.use(
    OpenApiValidator.middleware({
      apiSpec,
      validateRequests: true,
      validateResponses: false,
      // full: a date must exist (2030-02-30 is refused with 400), not only match the pattern, so it never reaches the database
      ajvFormats: { mode: 'full' },
      // Cookie auth is enforced by requireAuth alone; the validator would need cookie-parser
      validateSecurity: false,
    }),
  );

  app.get('/api/health', async (req, res) => {
    try {
      await query('SELECT 1');
    } catch {
      return res.status(503).json({ error: { code: 'internal', message: 'Databasen svarer ikke' } });
    }
    res.json({ status: 'ok' });
  });

  if (config.authDevLogin) app.use(devLoginRouter);
  app.use(freelancerCodeRouter);
  app.use(meRouter);
  app.use(logoutRouter);
  app.use(employeesRouter);
  app.use(freelancersRouter);
  app.use(artistsRouter);
  app.use(agentRouter);
  app.use(productionRouter);
  app.use(setupsRouter);
  app.use(importRouter);
  app.use(showImportRouter);
  app.use(showsRouter);
  app.use(changesRouter);
  app.use(checkupsRouter);
  app.use(correctionsRouter);
  app.use(missingShowsRouter);
  app.use(roundsRouter);
  app.use(tasksRouter);
  app.use(settingsRouter);
  app.use(systemoneRouter);
  app.use(staffingRouter);
  app.use(answersRouter);
  app.use(answerLinksRouter);

  app.use('/api', notFoundApi);
  app.use(errorHandler);
  return app;
}
