import type { Project, ProjectFile } from '../types';
import { starter } from '../features/ide/starter';

const key = 'resurrect:studio:v1';
const createdAt = new Date().toISOString();
export const localProject: Project = {
  id: 'local',
  userId: '',
  name: 'Local workspace',
  language: 'html',
  description: null,
  status: 'active',
  createdAt,
  updatedAt: createdAt,
};
const sample = `interface Build {
  name: string
  passed: boolean
}

const checks: Build[] = [
  { name: "Compile", passed: true },
  { name: "Tests", passed: true },
]

for (const check of checks) {
  console.log(check.name, check.passed ? "passed" : "failed")
}
`;

function file(path: string, content: string, isDirectory = false): ProjectFile {
  return {
    path,
    name: path.split('/').pop()!,
    content,
    isDirectory,
    id: crypto.randomUUID(),
    projectId: 'local',
    createdAt,
    updatedAt: createdAt,
  };
}
function readLocal(): ProjectFile[] {
  const encoded = localStorage.getItem(key);
  const entries = encoded ? JSON.parse(encoded) : { ...starter, 'main.ts': sample };
  if (!entries || Array.isArray(entries) || typeof entries !== 'object')
    throw new Error('Unable to read this browser workspace.');
  return Object.entries(entries).map(([path, value]) => {
    if (typeof value !== 'string') throw new Error('Invalid local file ' + path);
    return file(path.replace(/\/$/, ''), value, path.endsWith('/'));
  });
}
export function writeLocal(files: ProjectFile[]) {
  localStorage.setItem(
    key,
    JSON.stringify(Object.fromEntries(files.map((f) => [f.path + (f.isDirectory ? '/' : ''), f.content]))),
  );
}
function validPath(files: ProjectFile[], path: string, skip?: string) {
  if (
    !path ||
    path.length > 200 ||
    path
      .split('/')
      .some((part) => !part || part === '.' || part === '..' || part.includes('\\') || part.includes('\0'))
  )
    throw new Error('Choose a valid relative path.');
  if (
    files.some((f) => f.id !== skip && (f.path === path || (!f.isDirectory && path.startsWith(f.path + '/'))))
  )
    throw new Error('That path is already in use.');
}
export function browserFiles() {
  let files: ProjectFile[];
  const commit = (next: ProjectFile[]) => {
    writeLocal(next);
    files = next;
  };
  const find = (id: string) => {
    const f = files.find((x) => x.id === id);
    if (!f) throw new Error('File no longer exists.');
    return f;
  };
  return {
    async getFiles() {
      return (files ??= readLocal());
    },
    async updateContent(id: string, content: string) {
      const updated = { ...find(id), content };
      commit(files.map((f) => (f.id === id ? updated : f)));
      return updated;
    },
    async createFile(
      _id: string,
      { path, isDirectory = false, content = '' }: { path: string; isDirectory?: boolean; content?: string },
    ) {
      validPath(files, path);
      const item = file(path, content, isDirectory);
      commit([...files, item]);
      return item;
    },
    async deleteFile(id: string) {
      const item = find(id);
      if (item.path === 'index.html') throw new Error('Keep index.html as the local preview entry point.');
      commit(files.filter((f) => f.id !== id && !f.path.startsWith(item.path + '/')));
    },
    async renameFile(id: string, path: string) {
      const item = find(id);
      if (item.path === 'index.html') throw new Error('Keep index.html as the local preview entry point.');
      validPath(files, path, id);
      if (path.startsWith(item.path + '/')) throw new Error('Choose a different folder.');
      const next = files.map((f) =>
        f.id === id
          ? { ...f, path, name: path.split('/').pop()! }
          : f.path.startsWith(item.path + '/')
            ? { ...f, path: path + f.path.slice(item.path.length) }
            : f,
      );
      if (new Set(next.map((f) => f.path)).size !== next.length)
        throw new Error('A file already exists there.');
      commit(next);
      return find(id);
    },
  };
}

export async function exportProject(files: ProjectFile[]) {
  const { zipSync, strToU8 } = await import('fflate');
  const entries = files.filter(
    (f) => !f.isDirectory && !f.path.startsWith('/') && !f.path.split(/[\\/]/).includes('..'),
  );
  const data = zipSync(Object.fromEntries(entries.map((f) => [f.path, strToU8(f.content)])));
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'application/zip' }));
  anchor.download = 'workspace.zip';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 10000);
}
