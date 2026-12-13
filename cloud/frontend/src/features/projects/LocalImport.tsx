import { useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../auth/AuthContext';

function readWorkspace(): Record<string, string> | null {
  try {
    const files = JSON.parse(localStorage.getItem('resurrect:studio:v1') || 'null');
    if (typeof files?.['index.html'] === 'string') return files;
  } catch {
    /* Storage may be unavailable. */
  }
  return null;
}

export default function LocalImport({ expanded }: { expanded: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [files] = useState(readWorkspace);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(expanded);
  const [name, setName] = useState('Local workspace');

  async function copy() {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/projects/from-studio', { name, files });
      navigate('/projects/' + data.data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create project');
      setBusy(false);
    }
  }

  if (!files) return null;
  return (
    <section className="mb-6 rounded-xl border border-neutral-800 bg-neutral-950 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-4">
        <CloudUpload size={22} color="#b39bff" />
        <div>
          <Link to="/editor" className="font-medium hover:underline">
            Local workspace
          </Link>
          <p className="text-xs mt-1 text-neutral-400">
            {Object.keys(files).filter((key) => !key.endsWith('/')).length} files on this device
          </p>
        </div>
        <button className="ml-auto text-violet-300" onClick={() => setReview(!review)}>
          {review ? 'Cancel' : 'Save to cloud'}
        </button>
      </div>
      {review && (
        <div className="mt-4 space-y-3 border-t border-neutral-800 pt-4">
          <p>Save a copy to {user?.email}. Check the files for secrets before uploading.</p>
          <p className="break-all font-mono text-xs text-neutral-400">{Object.keys(files).join(' · ')}</p>
          <div className="flex flex-wrap gap-3">
            <input
              aria-label="Project name"
              className="rounded bg-neutral-800 p-2"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="action" disabled={busy || !name.trim()} onClick={copy}>
              {busy ? 'Saving…' : 'Create project'}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-red-300">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
