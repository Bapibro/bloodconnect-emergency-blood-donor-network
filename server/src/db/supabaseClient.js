import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { createPgliteSupabaseClient } from './pgliteAdapter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let supabaseInstance = null;
let pgliteInstance = null;
let dbMode = 'uninitialized';

export async function connectDatabase() {
  if (supabaseInstance) {
    return { mode: dbMode };
  }

  if (env.usePglite) {
    const { PGlite } = await import('@electric-sql/pglite');
    pgliteInstance = new PGlite();
    const migrationPath = path.resolve(__dirname, '../../../supabase/migrations/001_initial_schema.sql');
    const sql = fs.readFileSync(migrationPath, 'utf8');
    await pgliteInstance.exec(sql);
    supabaseInstance = createPgliteSupabaseClient(pgliteInstance);
    dbMode = 'pglite';
    console.log('[DB] Connected to local PostgreSQL (PGlite) with Supabase migration schema');
    return { mode: 'pglite' };
  }

  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error(
      'FATAL: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in production.'
    );
  }

  supabaseInstance = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // Verify live connectivity to Supabase PostgreSQL
  const { error } = await supabaseInstance.from('users').select('id', { count: 'exact', head: true });
  if (error) {
    throw new Error(`Supabase connection check failed: ${error.message}`);
  }

  dbMode = 'supabase';
  console.log('[DB] Connected to Supabase PostgreSQL');
  return { mode: 'supabase' };
}

export function getSupabase() {
  if (!supabaseInstance) {
    throw new Error('Database not initialized. Call connectDatabase() first.');
  }
  return supabaseInstance;
}

export async function checkDatabaseHealth() {
  if (!supabaseInstance) return false;
  try {
    const { error } = await supabaseInstance
      .from('users')
      .select('id', { count: 'exact', head: true });
    return !error;
  } catch {
    return false;
  }
}

export async function disconnectDatabase() {
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
  supabaseInstance = null;
  dbMode = 'uninitialized';
}

export function throwIfDbError(error, fallbackMessage = 'Database operation failed') {
  if (!error) return;
  const err = new Error(error.message || fallbackMessage);
  if (error.code === '23505') {
    err.statusCode = 409;
    err.message = 'Duplicate value violates unique constraint.';
  } else if (error.code === '23503' || error.code === '23514' || error.code === '22P02') {
    err.statusCode = 400;
  } else if (error.code === 'PGRST116') {
    err.statusCode = 404;
  }
  throw err;
}
