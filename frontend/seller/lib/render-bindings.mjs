import { createPool, PostgresDatabase, PostgresDocuments } from './render-postgres.mjs';

// This module replaces cloudflare:workers only in the Render/Next.js build.
const pool = process.env.DATABASE_URL ? createPool(process.env.DATABASE_URL) : undefined;
export const env = {
  ...process.env,
  APP_RUNTIME: 'render',
  DB: pool ? new PostgresDatabase(pool) : undefined,
  BUCKET: pool ? new PostgresDocuments(pool) : undefined,
};
