import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../auth/AuthContext';

function readWorkspace(): Record<string,string> | null {
  try {
    const files = JSON.parse(localStorage.getItem('resurrect:studio:v1') || 'null');
    if (typeof files?.['index.html'] === 'string') return files;
  } catch { /* Storage may be unavailable. */ }
  return null;
}

export default function LocalImport() {
  const {user} = useAuth();
  const navigate = useNavigate();
  const [files] = useState(readWorkspace);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const [name, setName] = useState('Local workspace');

  async function copy() {
    setBusy(true);
    setError('');
    try {
      const {data} = await api.post('/projects/from-studio', {name, files});
      navigate('/projects/' + data.data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create project');
      setBusy(false);
    }
  }

  return <section className="mb-6 rounded-xl border border-neutral-800 bg-neutral-950 p-4 text-sm">
    <div className="flex flex-wrap items-center gap-4">
      <a href="/" className="text-emerald-300">ResurrectCI</a>
      <a href="/editor">Local editor</a>
      <a href="/dashboard" onClick={()=>sessionStorage.setItem('guest_mode','true')}>CI dashboard</a>
      {files && <button className="ml-auto text-emerald-300" onClick={()=>setReview(!review)}>
        {review ? 'Cancel' : 'Import local workspace'}
      </button>}
    </div>
    {review && files && <div className="mt-4 space-y-3 border-t border-neutral-800 pt-4">
      <p>Copy these files to a new CloudOne project for {user?.email}. Local files stay on this device. Check for secrets before copying.</p>
      <p className="break-all font-mono text-neutral-400">{Object.keys(files).join(' · ')}</p>
      <input aria-label="Project name" className="mr-3 rounded bg-neutral-800 p-2" maxLength={100} value={name} onChange={e=>setName(e.target.value)}/>
      <button className="rounded bg-emerald-300 p-2 text-black" disabled={busy || !name.trim()} onClick={copy}>{busy?'Copying…':'Create cloud copy'}</button>
      {error && <p role="alert" className="text-red-300">{error}</p>}
    </div>}
  </section>
}
