import { Pool } from 'pg';
import { config } from '../config/env';
import { logger } from '../utils/logger';

// Use plain TCP only for the loopback development database.
function buildPoolConfig() {
  const url = new URL(config.databaseUrl);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return {
    host: url.hostname,
    port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    max: 5,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
    ssl: local && config.isDevelopment ? false : { rejectUnauthorized: true },
  };
}

export const pool = new Pool(buildPoolConfig());

// Log pool errors so they're never silently swallowed
pool.on('error', (err) => {
  logger.error('Unexpected PostgreSQL pool error', { message: err.message });
});

/**
 * Verify the database connection on startup.
 * Call this from index.ts before starting the HTTP server.
 */
export async function connectDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    logger.info('Database connection established');
  } finally {
    client.release();
  }
}
