const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { once } = require('node:events');

// Tests only use local fixtures and a temporary bare origin.
process.env.DATABASE_URL = 'postgresql://localhost:55432/fixture';
process.env.JWT_SECRET = 'workspace-test-session-secret-fixture';
process.env.GROQ_API_KEY = 'local-fixture';
const { gitService } = require('../dist/services/gitService');
const { githubService } = require('../dist/services/githubService');
const { fileRepository } = require('../dist/repositories/fileRepository');

test('staging preserves unselected files, uses the imported subfolder and rejects moved heads', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'workspace-git-test-'));
  const origin = join(dir, 'fixture.git');
  const env = { ...process.env };
  t.after(() => {
    for (const key of ['GIT_CONFIG_GLOBAL', 'GIT_ALLOW_PROTOCOL']) {
      if (env[key]) process.env[key] = env[key];
      else delete process.env[key];
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '--bare', '--initial-branch=main', origin);
  const config = join(dir, 'gitconfig');
  writeFileSync(config, '[url "' + origin + '"]\n  insteadOf = https://github.com/fixture/workspace.git\n');
  process.env.GIT_CONFIG_GLOBAL = config;
  process.env.GIT_ALLOW_PROTOCOL = 'file';
  const link = { githubRepo: 'fixture/workspace', defaultBranch: 'main', rootDirectory: 'site' };
  const files = [
    { path: 'a.js', content: 'first' },
    { path: 'b.js', content: 'keep' },
  ];
  t.mock.method(fileRepository, 'findAllByProject', async () => files);
  const push = (paths, head) => gitService.commitAndPush('id', 'Local test', link, 'fixture', paths, head);
  const first = await push(['a.js', 'b.js'], null);
  files[0].content = 'edited';
  files[1].content = 'unstaged';
  const second = await push(['a.js'], first.commitHash);
  assert.equal(git('--git-dir', origin, 'show', 'main:site/a.js'), 'edited');
  assert.equal(git('--git-dir', origin, 'show', 'main:site/b.js'), 'keep');
  await assert.rejects(push(['b.js'], first.commitHash), /branch changed/);
  assert.equal(git('--git-dir', origin, 'rev-parse', 'main'), second.commitHash);
});

test('builds and reviews use project ownership and keep provider credentials on the server', async (t) => {
  const express = require('express');
  const axios = require('axios');
  const { projectService } = require('../dist/services/projectService');
  const { fileService } = require('../dist/services/fileService');
  const { ApiError } = require('../dist/utils/ApiError');
  const auth = require('../dist/middleware/authenticate');
  const reviewer = require('../../../backend/services/groqService.js');
  t.mock.method(auth, 'authenticate', (req, res, next) => {
    req.user = { id: 'owner' };
    next();
  });
  t.mock.method(projectService, 'getProject', async (id, uid) => {
    if (id !== 'mine' || uid !== 'owner') throw ApiError.notFound('Project not found');
  });
  t.mock.method(githubService, 'getLinkedRepo', async () => ({ githubRepo: 'fixture/workspace' }));
  t.mock.method(githubService, 'getConnection', async () => ({ accessToken: 'fixture-private-token' }));
  t.mock.method(fileService, 'getFile', async () => ({
    projectId: 'mine',
    path: 'app.js',
    content: 'let n=0',
  }));
  t.mock.method(axios, 'create', (opts) => {
    assert.equal(opts.baseURL, 'https://api.github.com/repos/fixture/workspace/');
    assert.equal(opts.headers.Authorization, 'Bearer fixture-private-token');
    return {
      get: async (path) => {
        if (path === 'actions/runs')
          return { data: { workflow_runs: [{ id: 3, name: 'CI', conclusion: 'failure' }] } };
        if (path === 'pulls') return { data: [{ number: 5, title: 'example', head: { ref: 'branch' } }] };
        if (path === 'pulls/5') return { data: 'diff --git a/a b/a\n' + 'x'.repeat(41000) };
        throw new Error('Unexpected request');
      },
    };
  });
  t.mock.method(reviewer, 'reviewCommitDiff', async (diff) => {
    assert.equal(diff.length, 40000);
    return { summary: 'Reviewed', issues: [] };
  });
  t.mock.method(reviewer, 'scanFile', async () => ({ issues: [{ line: 1, description: 'Test issue' }] }));
  const app = express();
  app.use('/checks', require('../dist/routes/checks').default);
  app.use((e, req, res, next) => res.status(e.statusCode || 500).json({ error: e.message }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const request = (path, method = 'GET') =>
    fetch('http://127.0.0.1:' + server.address().port + '/checks/' + path, { method });
  assert.equal((await request('other')).status, 404);
  assert.equal((await request('other/files/1/review', 'POST')).status, 404);
  assert.equal((await request('mine/pulls/invalid/review', 'POST')).status, 400);
  const { data } = await (await request('mine')).json();
  assert.equal(data.runs[0].state, 'failure');
  assert.equal(data.pulls[0].number, 5);
  assert.ok(!JSON.stringify(data).includes('fixture-private-token'));
  const pr = await (await request('mine/pulls/5/review', 'POST')).json();
  assert.ok(pr.data.truncated);
  assert.equal(pr.data.summary, 'Reviewed');
  const file = await (await request('mine/files/1/review', 'POST')).json();
  assert.equal(file.data.issues[0].file, 'app.js');
});
