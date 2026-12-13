import axios from 'axios';
import { Router } from 'express';
import { fileService } from '../services/fileService';
import { query } from '../db/query';
import { authenticate } from '../middleware/authenticate';
import { githubService } from '../services/githubService';
import { projectService } from '../services/projectService';
import { ApiError } from '../utils/ApiError';

const router = Router();
router.use(authenticate);

// Both operations use the signed-in owner's linked repository. The browser never
// supplies a remote URL or receives a GitHub credential.
async function repository(id: string, userId: string) {
  await projectService.getProject(id, userId);
  const link = await githubService.getLinkedRepo(id);
  if (!link) return null;
  const repo = link.githubRepo;
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || ['.', '..'].includes(repo.split('/')[1])) {
    throw ApiError.badRequest('Invalid repository. Reconnect GitHub in the editor.');
  }
  const account = await githubService.getConnection(userId);
  if (!account) throw ApiError.conflict('Reconnect GitHub in Settings to load checks.');
  const api = axios.create({
    baseURL: 'https://api.github.com/repos/' + repo + '/',
    headers: { Authorization: 'Bearer ' + account.accessToken, Accept: 'application/vnd.github+json' },
    timeout: 12000,
    maxRedirects: 0,
    maxContentLength: 5 * 1024 * 1024,
  });
  return { repo, api };
}

type Run = {
  id: number;
  name: string;
  display_title: string;
  head_branch: string;
  status: string;
  conclusion: string | null;
  created_at: string;
};
type Pull = { number: number; title: string; user: { login: string }; head: { ref: string }; draft: boolean };

router.get('/:id', async (req, res) => {
  const linked = await repository(req.params.id, req.user!.id);
  if (!linked) {
    res.json({ data: null });
    return;
  }
  const { api, repo } = linked;
  const [runs, pulls] = await Promise.allSettled([
    api.get<{ workflow_runs: Run[] }>('actions/runs', { params: { per_page: 12 } }),
    api.get<Pull[]>('pulls', { params: { state: 'open', per_page: 20 } }),
  ]);
  res.json({
    data: {
      repo,
      runs:
        runs.status === 'fulfilled'
          ? runs.value.data.workflow_runs.map((run) => ({
              id: run.id,
              name: run.name,
              title: run.display_title,
              branch: run.head_branch,
              state: run.conclusion || run.status,
              createdAt: run.created_at,
            }))
          : null,
      pulls:
        pulls.status === 'fulfilled'
          ? pulls.value.data.map((pull) => ({
              number: pull.number,
              title: pull.title,
              author: pull.user?.login,
              branch: pull.head.ref,
              draft: pull.draft,
            }))
          : null,
    },
  });
});

const limit = 40000;
function normalizeIssues(items: unknown, file?: string) {
  if (!Array.isArray(items)) throw new Error('Invalid review');
  return items.slice(0, 100).map((item) => ({
    file: file || String(item.file || ''),
    line: Number(item.line) || null,
    severity: String(item.severity || 'info'),
    description: String(item.description || ''),
    fix: String(item.fix || ''),
  }));
}
const reviewable = (path: string) =>
  !path.split('/').some((name) => name.startsWith('.')) &&
  /\.(?:[cm]?[jt]sx?|py|html?|css|scss|go|rb|java|rs|cpp|c|php|sql)$/i.test(path);

router.get('/:id/files', async (req, res) => {
  await projectService.getProject(req.params.id, req.user!.id);
  const files = await query<{ id: string; path: string }>(
    'SELECT id,path FROM project_files WHERE project_id=$1 AND NOT is_directory ORDER BY path',
    [req.params.id],
  );
  res.json({ data: files.rows.filter((f) => reviewable(f.path)) });
});

router.post('/:id/files/:fileId/review', async (req, res) => {
  const file = await fileService.getFile(req.params.fileId, req.user!.id);
  if (file.projectId !== req.params.id || file.isDirectory || !reviewable(file.path))
    throw ApiError.notFound('Reviewable file not found.');
  if (!file.content.trim()) throw ApiError.badRequest('Save some code before requesting a review.');
  if (!process.env.GROQ_API_KEY) throw new ApiError(503, 'AI reviews require GROQ_API_KEY on the server.');
  try {
    const { scanFile } = require('../../../../backend/services/groqService.js');
    const result = await scanFile(file.content.slice(0, limit), file.path);
    const issues = normalizeIssues(result.issues, file.path);
    res.json({
      data: {
        summary: issues.length ? 'Review suggestions' : 'No issues reported.',
        issues,
        truncated: file.content.length > limit,
      },
    });
  } catch {
    throw new ApiError(
      502,
      'The AI reviewer could not complete the file review. Check the provider and retry.',
    );
  }
});

router.post('/:id/pulls/:number/review', async (req, res) => {
  if (!/^[1-9]\d{0,9}$/.test(req.params.number)) throw ApiError.badRequest('Invalid pull request number.');
  const linked = await repository(req.params.id, req.user!.id);
  if (!linked) throw ApiError.conflict('Link a repository in the editor first.');
  if (!process.env.GROQ_API_KEY) throw new ApiError(503, 'AI reviews require GROQ_API_KEY on the server.');
  const { api, repo } = linked;
  const { data: diff } = await api
    .get<string>('pulls/' + req.params.number, {
      headers: { Accept: 'application/vnd.github.diff' },
      responseType: 'text',
      maxContentLength: 2000000,
    })
    .catch(() => {
      throw new ApiError(502, 'Unable to read the diff. Check repository access and pull request size.');
    });
  if (!diff.trim() || !diff.startsWith('diff --git'))
    throw ApiError.badRequest('No reviewable changes found.');
  try {
    // Share the original ResurrectCI reviewer without creating a second account.
    const { reviewCommitDiff } = require('../../../../backend/services/groqService.js');
    const result = await reviewCommitDiff(diff.slice(0, limit), repo + ' #' + req.params.number);
    if (typeof result.summary !== 'string' || !Array.isArray(result.issues)) throw new Error();
    const issues = normalizeIssues(result.issues);
    res.json({ data: { summary: result.summary, issues, truncated: diff.length > limit } });
  } catch {
    throw new ApiError(
      502,
      'The AI reviewer could not complete the review. Check the configured provider and retry.',
    );
  }
});

export default router;
