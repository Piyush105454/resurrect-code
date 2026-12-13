import express, { Application } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config/env';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import healthRouter from './routes/health';
import checksRouter from './routes/checks';
import authRouter from './routes/auth';
import projectsRouter from './routes/projects';
import domainsRouter from './routes/domains';
import { projectFileRouter, fileRouter } from './routes/files';
import executionRouter from './routes/execution';
import aiRouter from './routes/ai';
import githubRouter, { projectGithubRouter } from './routes/github';
import deploymentRouter, { projectDeploymentRouter } from './routes/deployments';
import vmRouter, { deploymentActionsRouter, projectDeployRouter } from './routes/vm';

export function createApp(): Application {
  const app = express();

  // ── Core middleware ────────────────────────────────────────────────────────

  app.use(
    cors({
      origin: new URL(config.frontendUrl).origin,
      credentials: true, // Required for cookies
    })
  );

  app.use('/api/projects/from-studio', express.json({ limit: '5mb' }));
  // File content may exceed Express's 100 KB default after JSON escaping.
  app.use(['/api/files', '/api/projects/:id/files'], express.json({ limit: '3mb' }));
  app.use(express.json());

  /**
   * cookie-parser — parses Cookie header into req.cookies.
   * Required to read the httpOnly JWT token from incoming requests.
   */
  app.use(cookieParser());

  app.use(requestLogger);

  // ── Routes ─────────────────────────────────────────────────────────────────

  app.use('/api/health', healthRouter);
  app.use('/api/checks', checksRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/projects/:id/domains', domainsRouter);
  app.use('/api/projects/:projectId/files', projectFileRouter);
  app.use('/api/files', fileRouter);
  app.use('/api/execution', executionRouter);
  app.use('/api/projects/:id/ai', aiRouter);
  app.use('/api/github', githubRouter);
  app.use('/api/projects/:id/github', projectGithubRouter);
  app.use('/api/projects/:id/deployments', projectDeploymentRouter);
  app.use('/api/projects/:id/deploy', projectDeployRouter);
  app.use('/api/deployments', deploymentRouter);
  app.use('/api/deployments', deploymentActionsRouter);
  app.use('/api/vm', vmRouter);

  // ── Error handler — must be last ───────────────────────────────────────────

  app.use(errorHandler);

  return app;
}
