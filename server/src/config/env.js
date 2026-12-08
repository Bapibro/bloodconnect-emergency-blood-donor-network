import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('FATAL: JWT_SECRET must be set and at least 32 characters in production.');
}

const rawOrigins = [
  process.env.FRONTEND_URL,
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:5174',
]
  .filter(Boolean)
  .flatMap((val) => String(val).split(','))
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(new Set(rawOrigins));

const aiProvider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const genericAiKey = process.env.AI_API_KEY || '';

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: (process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173').replace(
    /\/+$/,
    ''
  ),
  allowedOrigins,
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS === 'true',

  // Supabase PostgreSQL configuration (server-side only; never expose service role key to client)
  supabaseUrl: (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),

  // Local PostgreSQL (PGlite WASM) mode for automated tests & zero-setup local dev
  usePglite:
    process.env.USE_PGLITE === 'true' ||
    process.env.USE_MEMORY_DB === 'true' ||
    (!process.env.SUPABASE_URL && process.env.NODE_ENV !== 'production'),

  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
  jwtSecret: process.env.JWT_SECRET || 'bloodconnect-dev-only-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'BloodConnect Alerts <alerts@bloodconnect.local>',
  },
  ai: {
    provider: aiProvider,
    geminiApiKey:
      process.env.GEMINI_API_KEY || (aiProvider !== 'openai' ? genericAiKey : ''),
    openAiApiKey:
      process.env.OPENAI_API_KEY || (aiProvider === 'openai' ? genericAiKey : ''),
    model: process.env.AI_MODEL || (aiProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.0-flash'),
  },
};
