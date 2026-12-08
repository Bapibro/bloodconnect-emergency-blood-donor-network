# BloodConnect — Production Deployment Guide (MongoDB Atlas + Render + Vercel)

**Student:** Saurabh Mukherjee (`BT240114CS`)  
**Stack:** React + Vite (Vercel) | Node.js + Express + Socket.IO (Render) | MongoDB Atlas

---

## 1. Production Environment Variable Checklist

### Backend (Render Web Service — Root Directory: `server`)
| Variable | Required | Example / Notes |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | `5000` (or Render's injected `PORT`) |
| `MONGODB_URI` | Yes | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/bloodconnect?retryWrites=true&w=majority` |
| `JWT_SECRET` | Yes | Strong random string, **minimum 32 characters** (required in production) |
| `FRONTEND_URL` | Yes | Exact Vercel domain, e.g. `https://bloodconnect.vercel.app` (supports comma-separated list) |
| `ALLOW_VERCEL_PREVIEWS` | Optional | `true` to allow `https://*.vercel.app` preview deployments |
| `AI_PROVIDER` | Optional | `gemini` or `openai` (rule-based fallback works without an AI key) |
| `AI_API_KEY` | Optional | Gemini or OpenAI API key if external AI responses are enabled |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | SMTP credentials for email notifications & password reset emails |

### Frontend (Vercel Project — Root Directory: `client`)
| Variable | Required | Example / Notes |
|---|---|---|
| `VITE_API_URL` | Yes | Deployed Render backend origin (no trailing slash), e.g. `https://bloodconnect-api.onrender.com` |

---

## 2. Step-by-Step Deployment Instructions

### Step A: Configure MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a database user with **Read and write to any database** permissions.
3. Under **Network Access**, add `0.0.0.0/0` (or Render outbound IP ranges) so Render can connect.
4. Copy the SRV connection string (`mongodb+srv://...`) and replace `<password>` and database name (`bloodconnect`).

### Step B: Push Code to GitHub
1. Create a new GitHub repository named `bloodconnect-emergency-blood-donor-network`.
2. Push your local `main` branch:
   ```bash
   git remote add origin https://github.com/<your-username>/bloodconnect-emergency-blood-donor-network.git
   git push -u origin main
   ```
   *(Verify `.env` is never committed — `.gitignore` blocks all `.env` files.)*

### Step C: Deploy Backend to Render
1. Log in to [Render](https://render.com) and click **New → Blueprint** (uses root [`render.yaml`](../render.yaml)) or **New → Web Service**.
2. Connect your GitHub repository:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Add the production environment variables from Section 1 (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`).
4. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns:
   ```json
   {
     "status": "ok",
     "service": "BloodConnect API",
     "environment": "production",
     "database": "connected"
   }
   ```

### Step D: Deploy Frontend to Vercel
1. Log in to [Vercel](https://vercel.com) and click **Add New → Project**.
2. Import your GitHub repository:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   *(SPA routing rewrites are handled automatically by [`client/vercel.json`](../client/vercel.json).)*
3. Set Environment Variable: `VITE_API_URL=https://<your-render-service>.onrender.com`
4. Deploy and copy your live Vercel URL (`https://<your-app>.vercel.app`).

### Step E: Final CORS & End-to-End Smoke Test
1. Update `FRONTEND_URL` in Render to match your exact Vercel URL and trigger a redeploy (if you used a placeholder earlier).
2. Open your live Vercel URL and verify:
   - Health check & donor search load real data from MongoDB Atlas.
   - Registering a donor/patient, logging in, creating a blood request, donor matching, notifications, and AI assistant all work end-to-end.
