import { pool } from '../db/pool';
import { Router } from 'express';
import { projectController } from '../controllers/projectController';
import { importController } from '../controllers/importController';
import { authenticate } from '../middleware/authenticate';

const router = Router();

// All project routes require authentication
router.use(authenticate);

// Copy a flat local workspace atomically. Never modify an existing project.
router.post('/from-studio', async (req, res) => {
  const { name, files } = req.body ?? {};
  const entries = Object.entries(files ?? {});
  if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
      typeof files?.['index.html'] !== 'string' || entries.length > 200 ||
      entries.some(([path, value]) => !/^[\w-][\w. -]{0,199}$/.test(path) ||
        typeof value !== 'string' || value.includes('\0'))) {
    res.status(400).json({error: 'Use a project name and up to 200 plain text files, including index.html. Remove hidden files first.'});
    return;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [project] } = await client.query(
      "INSERT INTO projects (user_id, name, language, status) VALUES ($1, $2, 'html', 'active') RETURNING id",
      [req.user!.id, name.trim()]
    );
    await client.query(
      'INSERT INTO project_files (project_id, path, name, content, is_directory) SELECT $1, key, key, value, false FROM jsonb_each_text($2::jsonb)',
      [project.id, JSON.stringify(files)]
    );
    await client.query('COMMIT');
    res.status(201).json({success: true, data: project});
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
