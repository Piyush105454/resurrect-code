import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import axios from 'axios';
import { fileRepository } from '../repositories/fileRepository';
import { githubService } from './githubService';
import { ApiError } from '../utils/ApiError';

const execute = promisify(execFile);

type Link = Awaited<ReturnType<typeof githubService.getLinkedRepo>>;

function fullPath(root: string, relative: string) {
  const name = root ? root + '/' + relative : relative;
  if (name.split('/').some((part) => !part || /^\.{1,2}$|^\.git$|^\.env($|\.)|[\\\0]/i.test(part))) {
    throw ApiError.badRequest('Invalid or private Git path.');
  }
  return name;
}

function validRepo(repo: string) {
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || /\/\.{1,2}$/.test(repo))
    throw ApiError.badRequest('Invalid repository.');
  return repo;
}

export const gitService = {
  async getStatus(projectId: string, link: Link, token?: string) {
    const files = await fileRepository.findAllByProject(projectId);
    const branch = link?.defaultBranch || 'main';
    let head: string | null = null;
    const blobs = new Map<string, string>();
    if (link && token) {
      const repo = validRepo(link.githubRepo);
      try {
        head = (await githubService.getLatestCommit(token, repo, branch)).sha;
        const tree = await githubService.getTree(token, repo, head);
        if (tree.truncated) throw ApiError.conflict('The GitHub tree is too large to compare safely.');
        for (const item of tree.files) blobs.set(item.path, item.sha);
      } catch (err) {
        // GitHub returns 409 for a newly created, empty repository.
        if (err instanceof ApiError) throw err;
        if (head || !axios.isAxiosError(err) || err.response?.status !== 409)
          throw ApiError.conflict('Could not compare this branch. Check GitHub access and refresh.');
      }
    }
    const modified: string[] = [],
      added: string[] = [];
    for (const file of files) {
      if (file.isDirectory || /(^|\/)\.env($|\.)/i.test(file.path)) continue;
      const sha = blobs.get(fullPath(link?.rootDirectory ?? '', file.path));
      if (!sha) added.push(file.path);
      else {
        const data = Buffer.from(file.content);
        const hash = createHash('sha1')
          .update('blob ' + data.length + '\0')
          .update(data)
          .digest('hex');
        if (hash !== sha) modified.push(file.path);
      }
    }
    // Import skips large and binary files. Missing paths must never imply deletion.
    return {
      branch,
      head,
      modified,
      added,
      deleted: [],
      untracked: [],
      ahead: 0,
      behind: 0,
      hasRemote: !!link,
    };
  },

  async getLog(link: Link, token?: string) {
    if (!link || !token) return [];
    type Commit = { sha: string; commit: { message: string; author: { name: string; date: string } } };
    const { data } = await axios
      .get<Commit[]>('https://api.github.com/repos/' + validRepo(link.githubRepo) + '/commits', {
        headers: { Authorization: 'Bearer ' + token },
        params: { sha: link.defaultBranch, per_page: 20 },
        timeout: 12000,
      })
      .catch(() => {
        throw ApiError.conflict('Unable to load the commit history.');
      });
    return data.map((c) => ({
      hash: c.sha.slice(0, 7),
      message: c.commit.message,
      author: c.commit.author.name,
      date: c.commit.author.date,
    }));
  },

  async commitAndPush(
    projectId: string,
    message: string,
    link: NonNullable<Link>,
    token: string,
    paths: string[],
    head: string | null,
  ) {
    const repo = validRepo(link.githubRepo);
    const branch = link.defaultBranch;
    const files = await fileRepository.findAllByProject(projectId);
    const selected = files.filter((f) => !f.isDirectory && paths.includes(f.path));
    if (!selected.length || selected.length !== paths.length)
      throw ApiError.badRequest('Refresh your staged files.');
    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'resurrect-git-'));
    try {
      const { PATH, HOME, GIT_CONFIG_GLOBAL, GIT_ALLOW_PROTOCOL, HTTPS_PROXY, NO_PROXY } = process.env;
      async function git(args: string[]) {
        const { stdout } = await execute('git', args, {
          cwd: workDir,
          timeout: 60000,
          env: {
            PATH,
            HOME,
            GIT_CONFIG_GLOBAL,
            GIT_ALLOW_PROTOCOL,
            HTTPS_PROXY,
            NO_PROXY,
            GIT_TERMINAL_PROMPT: '0',
            GIT_LITERAL_PATHSPECS: '1',
            GIT_CONFIG_COUNT: '1',
            GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
            GIT_CONFIG_VALUE_0:
              'Authorization: Basic ' + Buffer.from('x-access-token:' + token).toString('base64'),
          },
        });
        return stdout.trim();
      }
      await git(['init']);
      await git(['check-ref-format', '--branch', branch]);
      await git(['symbolic-ref', 'HEAD', 'refs/heads/' + branch]);
      await git(['config', 'user.email', 'editor@resurrectci.local']);
      await git(['config', 'user.name', 'ResurrectCI']);
      await git(['remote', 'add', 'origin', 'https://github.com/' + repo + '.git']);
      // Load the original tree into the index only. Preserve every unselected
      // path, including files outside the imported directory.
      if (head) {
        await git(['fetch', '--depth=1', '--no-tags', 'origin', 'refs/heads/' + branch]);
        const current = await git(['rev-parse', 'FETCH_HEAD']);
        if (current !== head)
          throw ApiError.conflict('The branch changed. Refresh Source Control before pushing.');
        await git(['update-ref', 'HEAD', current]);
        await git(['read-tree', 'HEAD']);
      }
      const staged: string[] = [];
      for (const file of selected) {
        const target = fullPath(link.rootDirectory, file.path);
        const destination = path.join(workDir, target);
        await fs.mkdir(path.dirname(destination), { recursive: true });
        await fs.writeFile(destination, file.content, 'utf8');
        staged.push(target);
      }
      await git(['add', '--', ...staged]);
      await git(['commit', '-m', message]);
      const commitHash = await git(['rev-parse', 'HEAD']);
      await git(['push', 'origin', 'HEAD:refs/heads/' + branch]);
      return { commitHash };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw ApiError.conflict('Push rejected. Refresh the branch and check your changes and write access.');
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
  },
};
