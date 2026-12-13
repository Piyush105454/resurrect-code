import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  CircleCheck,
  CircleX,
  Clock3,
  CodeXml,
  GitPullRequest,
  RefreshCw,
  Rocket,
  Sparkles,
  Workflow,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import api from '../services/api';
import { deploymentService, type ProjectSource } from '../services/deploymentService';
import { projectService } from '../services/projectService';
import type { Project } from '../types';

type Run = { id: number; name: string; title: string; branch: string; state: string; createdAt: string };
type Pull = { number: number; title: string; author: string; branch: string; draft: boolean };
type Checks = { repo: string; runs: Run[] | null; pulls: Pull[] | null };
type Review = {
  summary: string;
  truncated: boolean;
  issues: { file: string; line: number | null; severity: string; description: string; fix: string }[];
};

function ReviewButton({ endpoint, editor }: { endpoint: string; editor?: string }) {
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function requestReview() {
    setBusy(true);
    setError('');
    try {
      const result = await api.post<{ data: Review }>(endpoint);
      setReview(result.data.data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        disabled={busy}
        onClick={requestReview}
        className="inline-flex items-center gap-2 text-violet-300"
      >
        <Sparkles size={15} />
        {busy ? 'Reviewing…' : review ? 'Review again' : 'Review with AI'}
      </button>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {review && (
        <div className="bg-neutral-900 rounded-lg p-4 space-y-3">
          {review.truncated && (
            <p className="text-amber-300">Partial review of the first 40,000 characters.</p>
          )}
          <p>{review.summary}</p>
          {review.issues.map((issue, i) => (
            <div className="border-t border-neutral-700 pt-3 space-y-1" key={i}>
              <p className="text-xs text-violet-300">
                {issue.severity} · {issue.file}
                {issue.line ? ' · line ' + issue.line : ''}
              </p>
              {editor && (
                <Link
                  to={editor + '&line=' + (issue.line || 1)}
                  className="text-xs hover:underline text-violet-300"
                >
                  Open in editor ↗
                </Link>
              )}
              <p>{issue.description}</p>
              <p className="text-neutral-300 whitespace-pre-wrap">{issue.fix}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function FileReview({ id }: { id: string }) {
  const [files, setFiles] = useState<{ id: string; path: string }[]>();
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api
      .get('/checks/' + id + '/files')
      .then((r) => {
        if (current) setFiles(r.data.data);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [id]);
  const file = selected || files?.[0]?.id;
  return (
    <section className="border border-neutral-800 p-5 space-y-3">
      <h2 className="font-semibold inline-flex gap-2 items-center">
        <Sparkles size={17} className="text-violet-300" />
        Review a saved file
      </h2>
      <p className="text-neutral-400">
        Choose a file to review without a pull request. Running a review sends up to 40,000 characters of
        saved code to Groq.
      </p>
      {error ? (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      ) : !files ? (
        <p>Loading files…</p>
      ) : file ? (
        <div className="space-y-4">
          <select
            aria-label="File to review"
            className="block w-full sm:w-80 border border-neutral-700 bg-black rounded-lg py-2 px-3"
            value={file}
            onChange={(e) => setSelected(e.target.value)}
          >
            {files.map((f) => (
              <option key={f.id} value={f.id}>
                {f.path}
              </option>
            ))}
          </select>
          <ReviewButton
            key={file}
            endpoint={'/checks/' + id + '/files/' + file + '/review'}
            editor={'/projects/' + id + '?file=' + file}
          />
        </div>
      ) : (
        <p>Add a source file in the editor to start a review.</p>
      )}
    </section>
  );
}

function PullReview({ id, pull, repo }: { id: string; pull: Pull; repo: string }) {
  return (
    <article className="p-5 space-y-3 break-words">
      <a
        className="font-medium hover:underline"
        target="_blank"
        rel="noreferrer"
        href={'https://github.com/' + repo + '/pull/' + pull.number}
      >
        {pull.title} <span className="text-neutral-400">#{pull.number}</span>{' '}
        <ArrowUpRight className="inline" size={15} />
      </a>
      <p className="text-xs text-neutral-400">
        {pull.draft ? 'Draft · ' : ''}
        {pull.author} · {pull.branch}
      </p>
      <ReviewButton endpoint={'/checks/' + id + '/pulls/' + pull.number + '/review'} />
    </article>
  );
}

function State({ value }: { value: string }) {
  if (['failure', 'failed', 'timed_out', 'cancelled'].includes(value))
    return <CircleX className="shrink-0 text-red-400" size={18} />;
  if (['success', 'running'].includes(value))
    return <CircleCheck className="shrink-0 text-emerald-400" size={18} />;
  return <Clock3 className="shrink-0 text-amber-300" size={18} />;
}

function ProjectChecks({ id }: { id: string }) {
  const [source, setSource] = useState<ProjectSource>();
  const [checks, setChecks] = useState<Checks>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const data = await deploymentService.getSource(id);
        if (!current) return;
        setSource(data);
        if (data.repo) {
          const response = await api.get<{ data: Checks }>('/checks/' + id);
          if (current) setChecks(response.data.data);
        }
      } catch (e) {
        if (current) setError((e as Error).message);
      } finally {
        if (current) setLoading(false);
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [id, refresh]);
  const latest = source?.latest;
  return (
    <>
      <div className="flex flex-wrap gap-4 items-center text-sm">
        <Link className="action" to={'/projects/' + id}>
          <CodeXml size={16} />
          Open editor
        </Link>
        <Link className="inline-flex items-center gap-2" to={'/deployments/' + id}>
          <Rocket size={15} />
          Deployments
        </Link>
        <button
          aria-label="Refresh checks"
          className="ml-auto"
          disabled={loading}
          onClick={() => {
            setError('');
            setChecks(undefined);
            setLoading(true);
            setRefresh((n) => n + 1);
          }}
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-300">
          {error}{' '}
          <Link to="/settings" className="underline">
            Settings
          </Link>
        </p>
      )}
      {source && (
        <section className="p-5 border border-neutral-800 space-y-2 break-words">
          <h2 className="text-neutral-400">Latest deployment</h2>
          <div className="flex items-center gap-2 text-base font-medium">
            {latest && <State value={latest.status} />}
            {latest ? 'v' + latest.version + ' · ' + latest.status : 'No deployments yet'}
          </div>
          {latest?.commitMessage && <p>{latest.commitMessage}</p>}
          {latest?.error && (
            <pre className="text-red-300 overflow-auto max-h-60 text-xs whitespace-pre-wrap">
              {latest.error}
            </pre>
          )}
        </section>
      )}
      <FileReview id={id} />
      {loading && <p className="text-neutral-400">Loading checks…</p>}
      {source && !source.repo && (
        <section className="p-6 border border-neutral-800 space-y-3">
          <GitPullRequest className="text-violet-300" />
          <h2 className="font-semibold text-base">Connect this project to GitHub</h2>
          <p className="text-neutral-400">
            Use Source Control in the editor to link this project. You can also import a repository to see its
            workflow runs and review open pull requests.
          </p>
          <Link className="inline-flex text-violet-300 items-center gap-1" to="/dashboard?import=github">
            Import repository <ArrowUpRight size={16} />
          </Link>
        </section>
      )}
      {checks && (
        <>
          <div className="font-mono text-xs text-neutral-400 break-all">
            {checks.repo} · {source?.branch}
          </div>
          <div className="grid gap-4 lg:grid-cols-2 items-start">
            <section className="bg-neutral-950 rounded-xl border border-neutral-800 divide-y divide-neutral-800 min-w-0">
              <h2 className="font-semibold p-5 flex items-center gap-2">
                <Workflow size={18} />
                Recent workflow runs
              </h2>
              {!checks.runs?.length && (
                <p className="p-5 text-neutral-400">
                  {checks.runs
                    ? 'No workflow runs yet.'
                    : 'GitHub Actions unavailable. Check repository permissions.'}
                </p>
              )}
              {checks.runs?.map((run) => (
                <a
                  key={run.id}
                  href={'https://github.com/' + checks.repo + '/actions/runs/' + run.id}
                  target="_blank"
                  rel="noreferrer"
                  className="flex gap-3 p-5 hover:bg-neutral-900 items-start"
                >
                  <State value={run.state} />
                  <div className="min-w-0 space-y-1">
                    <p className="break-words">{run.title || run.name}</p>
                    <p className="text-xs text-neutral-400 break-words">
                      {run.name} · {run.branch} · {run.state} · {new Date(run.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </a>
              ))}
            </section>
            <section className="bg-neutral-950 rounded-xl border border-neutral-800 divide-y divide-neutral-800 min-w-0">
              <div className="p-5">
                <h2 className="font-semibold flex items-center gap-2">
                  <GitPullRequest size={18} />
                  Open pull requests
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                  Requesting a review sends the diff to Groq. Suggestions stay here until you leave this page.
                </p>
              </div>
              {!checks.pulls?.length && (
                <p className="p-5 text-neutral-400">
                  {checks.pulls
                    ? 'No open pull requests.'
                    : 'Unable to load pull requests. Check repository permissions.'}
                </p>
              )}
              {checks.pulls?.map((pull) => (
                <PullReview key={pull.number} repo={checks.repo} pull={pull} id={id} />
              ))}
            </section>
          </div>
        </>
      )}
    </>
  );
}

export default function ChecksPage() {
  const [params, setParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    projectService
      .getProjects()
      .then(setProjects)
      .catch((e) => setError(e.message));
  }, []);
  const selected = projects?.find((p) => p.id === params.get('project')) ?? projects?.[0];
  return (
    <AppShell
      title="Builds & reviews"
      headerRight={
        selected && (
          <select
            className="border border-neutral-800 bg-neutral-950 rounded-lg py-2 px-3 max-w-56"
            aria-label="Project"
            value={selected.id}
            onChange={(e) => setParams({ project: e.target.value })}
          >
            {projects?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )
      }
    >
      <main className="max-w-6xl mx-auto px-6 py-8 space-y-5 text-sm">
        {error ? (
          <p role="alert" className="text-red-300">
            {error}
          </p>
        ) : !projects ? (
          <p>Loading projects…</p>
        ) : selected ? (
          <ProjectChecks key={selected.id} id={selected.id} />
        ) : (
          <section className="border border-neutral-800 p-8 space-y-4">
            <GitPullRequest size={28} className="text-violet-300" />
            <h2 className="text-lg font-semibold">Start with a repository</h2>
            <p className="text-neutral-400">
              Import a GitHub project to see recent builds and review open pull requests.
            </p>
            <Link className="action" to="/dashboard?import=github">
              Import from GitHub
            </Link>
          </section>
        )}
      </main>
    </AppShell>
  );
}
