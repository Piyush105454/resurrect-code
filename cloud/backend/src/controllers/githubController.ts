import { randomBytes } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { githubService } from '../services/githubService';
import { gitService } from '../services/gitService';
import { projectService } from '../services/projectService';
import { config } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

export const githubController = {
  /**
   * GET /api/github/connect
   * Redirects the user to GitHub's OAuth authorization page.
   */
  async connect(req: Request, res: Response): Promise<void> {
    const back = req.query.returnTo === '/settings' ? '/settings' : '/dashboard';
    if (!config.githubClientId || !config.githubClientSecret) {
      res.redirect('/settings?github_error=not_configured');
      return;
    }
    const state = randomBytes(32).toString('hex');
    res.cookie('github_oauth', { state, userId: req.user!.id, back }, {
      httpOnly: true, sameSite: 'lax', secure: config.isProduction, path: '/cloud/api/github', maxAge: 600000,
    });
    res.redirect(githubService.getAuthorizationUrl(state, req.query.switch === '1'));
  },

  async callback(req: Request, res: Response): Promise<void> {
    const { code, state, error } = req.query;
    const pending = req.cookies?.github_oauth;
    res.clearCookie('github_oauth', { path: '/cloud/api/github' });
    const userId = req.user!.id;
    const back = pending?.back === '/settings' ? '/settings' : '/dashboard';
    if (!pending || pending.userId !== userId || typeof state !== 'string' || state !== pending.state) {
      res.redirect(back + '?github_error=invalid_callback');
      return;
    }
    if (error || typeof code !== 'string' || !code) {
      res.redirect(back + '?github_error=authorization_cancelled');
      return;
    }
    try {
      // Exchange code for access token
      const accessToken = await githubService.exchangeCode(code);

      // Get GitHub user profile
      const githubUser = await githubService.getGitHubUser(accessToken);

      // Save connection
      await githubService.saveConnection(userId, accessToken, githubUser.id, githubUser.login, githubUser.avatarUrl);

      logger.info('GitHub connected', { userId, login: githubUser.login });

      res.redirect(`${back}?github_connected=1`);
    } catch (err) {
      logger.error('GitHub callback failed', { message: (err as Error).message });
      res.redirect(`${back}?github_error=callback_failed`);
    }
  },

  /**
   * GET /api/github/status
   * Returns whether the current user has connected GitHub.
   */
  async status(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const connection = await githubService.getConnection(req.user!.id);
      res.json({
        success: true,
        data: {
          connected: !!connection,
          login: connection?.login ?? null,
          avatarUrl: connection?.avatarUrl ?? null,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * DELETE /api/github/disconnect
   */
  async disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await githubService.disconnect(req.user!.id);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/projects/:id/github/push
   * Publishes the project to GitHub (creates repo if needed, then pushes).
   *
   * Body: { message: string, repoName?: string, private?: boolean }
   */
  async push(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const projectId = req.params.id as string;
      const userId = req.user!.id;
      const { message = 'Initial commit from ResurrectCI', repoName, isPrivate = true, paths, head } = req.body as {
        message?: string; repoName?: string; isPrivate?: boolean; paths?: string[]; head?: string|null;
      };

      if (!Array.isArray(paths) || !paths.length || paths.some(path=>typeof path!=='string') ||
          (head !== null && (typeof head !== 'string' || !/^[a-f0-9]{40}$/.test(head))) ||
          typeof message !== 'string' || !message.trim() || typeof isPrivate !== 'boolean') {
        throw ApiError.badRequest('Select files and enter a commit message.');
      }
      // Verify project ownership
      const project = await projectService.getProject(projectId, userId);

      // Verify GitHub is connected
      const connection = await githubService.getConnection(userId);
      if (!connection) {
        throw ApiError.badRequest('Connect your GitHub account first');
      }

      // Check if repo already linked
      let linkedRepo = await githubService.getLinkedRepo(projectId);

      if (!linkedRepo) {
        // Create a new GitHub repo
        const name = repoName ?? project.name.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const repo = await githubService.createRepo(
          connection.accessToken,
          name,
          project.description ?? `Created with ResurrectCI`,
          isPrivate
        );
        await githubService.linkRepo(projectId, repo.fullName, repo.defaultBranch);
        linkedRepo = { githubRepo: repo.fullName, defaultBranch: repo.defaultBranch, source: 'ide', framework: null, rootDirectory: '' };
        logger.info('Created GitHub repo', { projectId, repo: repo.fullName });
      }

      // Commit and push
      const { commitHash } = await gitService.commitAndPush(
        projectId,
        message,
        linkedRepo, connection.accessToken, paths, head
      );

      res.json({
        success: true,
        data: {
          commitHash,
          repoUrl: `https://github.com/${linkedRepo.githubRepo}`,
          branch: linkedRepo.defaultBranch,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/projects/:id/github/status
   * Returns git status for the project.
   */
  async gitStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const projectId = req.params.id as string;
      const userId = req.user!.id;

      await projectService.getProject(projectId, userId);

      const connection = await githubService.getConnection(userId);
      const linkedRepo = await githubService.getLinkedRepo(projectId);

      const status = await gitService.getStatus(
        projectId,
        linkedRepo,
        connection?.accessToken
      );

      res.json({ success: true, data: { status, linkedRepo } });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/projects/:id/github/log
   * Returns recent commits.
   */
  async gitLog(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const projectId = req.params.id as string;
      const userId = req.user!.id;

      await projectService.getProject(projectId, userId);

      const link = await githubService.getLinkedRepo(projectId);
      const account = await githubService.getConnection(userId);
      const commits = await gitService.getLog(link, account?.accessToken);
      res.json({ success: true, data: { commits } });
    } catch (err) {
      next(err);
    }
  },
};
