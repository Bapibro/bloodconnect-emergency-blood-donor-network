import { ZodError } from 'zod';
import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  // PostgreSQL / Supabase error mapping
  if (err?.code === '22P02') {
    return res.status(400).json({ error: 'Invalid identifier format.' });
  }
  if (err?.code === '23505') {
    return res.status(409).json({ error: 'Duplicate value violates unique constraint.' });
  }
  if (err?.code === '23503' || err?.code === '23514') {
    return res.status(400).json({ error: err.message || 'Constraint validation failed.' });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'An unexpected server error occurred.'
      : err.message || 'Server error';

  if (statusCode >= 500) {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({ error: message });
}
