import { ApiError } from '../utils/ApiError';
import { pool } from '../db/pool';
import { Router } from 'express';
import { projectController } from '../controllers/projectController';
import { importController } from '../controllers/importController';
import { authenticate } from '../middleware/authenticate';

const router = Router();

// All project routes require authentication
router.use(authenticate);

// Copy a local workspace atomically. Never modify an existing project.
router.post('/from-studio', async (req, res) => {
  const { name, files } = req.body ?? {};
  const entries = Object.entries(files ?? {});
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 100 ||
    typeof files?.['index.html'] !== 'string' ||
    entries.length > 200
  ) {
    throw ApiError.badRequest('Use a name and up to 200 files and folders, including index.html.');
  }
  const items = new Map<string, { path: string; name: string; content: string; directory: boolean }>();
  for (const [key, value] of entries) {
    const directory = key.endsWith('/');
    const parts = key.replace(/\/$/, '').split('/');
    if (
      key.length > 201 ||
      typeof value !== 'string' ||
      value.includes('\0') ||
      parts.some((segment) => !/^[\w-][\w. -]{0,199}$/.test(segment))
    ) {
      throw ApiError.badRequest(
        'Use plain text files and relative paths without hidden files or special characters.',
      );
    }
    if (Buffer.byteLength(value) > 512 * 1024) {
      throw ApiError.badRequest('Each file must be 512 KB or smaller.');
    }
    let path = '';
    for (const [i, segment] of parts.entries()) {
      path = path ? path + '/' + segment : segment;
      const folder = directory || i < parts.length - 1;
      if (items.has(path) && items.get(path)!.directory !== folder) {
        throw ApiError.badRequest('A file and folder cannot have the same path.');
      }
      items.set(path, { path, name: segment, content: folder ? '' : value, directory: folder });
      if (items.size > 200) throw ApiError.badRequest('Save up to 200 files and folders at a time.');
    }
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const {
      rows: [project],
    } = await client.query(
      "INSERT INTO projects (user_id, name, language, status) VALUES ($1, $2, 'html', 'active') RETURNING id",
      [req.user!.id, name.trim()],
    );
    await client.query(
      'INSERT INTO project_files (project_id, path, name, content, is_directory) SELECT $1,path,name,content,directory FROM jsonb_to_recordset($2::jsonb) AS entry(path text, name text, content text, directory boolean)',
      [project.id, JSON.stringify([...items.values()])],
    );
    await client.query('COMMIT');
    res.status(201).json({ success: true, data: project });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

router.get('/', projectController.getProjects);
router.post('/', projectController.createProject);
router.get('/:id', projectController.getProject);
router.delete('/:id', projectController.deleteProject);

// Source info (imported from GitHub?) + production deployment, for cards and overview
router.get('/:id/source', importController.getSource);

// Environment variables (values are write-only from the API)
router.get('/:id/env', importController.listEnv);
router.put('/:id/env', importController.setEnv);
router.delete('/:id/env/:key', importController.deleteEnv);

export default router;
