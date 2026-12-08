# BloodConnect — Production Deployment Guide (Supabase + Render + Vercel)

**Student:** Saurabh Mukherjee (`BT240114CS`)  
**Stack:** React + Vite (Vercel) | Node.js + Express + Socket.IO (Render) | Supabase PostgreSQL  
**Verified Production URLs:**
- **Frontend (Vercel):** https://bloodconnect-gold.vercel.app
- **Backend API (Render):** https://bloodconnect-api-n8vn.onrender.com (`GET /api/health`)

---

## 1. Production Environment Variable Checklist

### Backend (Render Web Service — Root Directory: `server`)
| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | `5000` (or Render-assigned port) |
| `SUPABASE_URL` | Yes | `https://<your-project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side secret key from Supabase Project Settings → API (never expose to client!) |
| `SUPABASE_ANON_KEY` | Optional | Public anon key from Supabase Project Settings → API |
| `JWT_SECRET` | Yes | Strong random secret (**at least 32 characters**) |
| `FRONTEND_URL` | Yes | Exact Vercel production URL (e.g., `https://bloodconnect.vercel.app`) |
| `ALLOW_VERCEL_PREVIEWS` | Optional | `true` to allow `https://*.vercel.app` preview deployments |
| `AI_PROVIDER` / `AI_API_KEY` | Optional | `gemini` or `openai` key (rule-based fallback works automatically without keys) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | SMTP credentials for email alerts |

### Frontend (Vercel Project — Root Directory: `client`)
| Variable | Required | Notes |
|---|---|---|
| `VITE_API_URL` | Yes | Deployed Render backend origin (no trailing slash), e.g. `https://bloodconnect-api.onrender.com` |

---

## 2. Step-by-Step Deployment

### Step A: Supabase PostgreSQL Setup
1. Create a free project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** and execute [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) to create all 10 tables, constraints, indexes, triggers, and RLS policies.
3. Copy `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from **Project Settings → API** (keep `SERVICE_ROLE_KEY` strictly server-side on Render).

### Step B: Render Backend Deployment
1. In [Render Dashboard](https://dashboard.render.com), select **New → Blueprint** (or **New → Web Service**) connected to `Bapibro/bloodconnect-emergency-blood-donor-network` (`main`).
2. Confirm settings from [`render.yaml`](../render.yaml):
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Add all backend environment variables (`NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, `FRONTEND_URL`).
4. Verify `https://<your-render-service>.onrender.com/api/health` returns `"status": "ok"` and `"database": "connected"`.

### Step C: Vercel Frontend Deployment
1. In [Vercel Dashboard](https://vercel.com), create or update the **frontend (`client`)** project connected to `Bapibro/bloodconnect-emergency-blood-donor-network`:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   *(SPA routing is handled by [`client/vercel.json`](../client/vercel.json).)*
2. Set `VITE_API_URL=https://<your-render-service>.onrender.com`.
3. Deploy, then update `FRONTEND_URL` in Render to your exact Vercel URL and redeploy Render if needed.
