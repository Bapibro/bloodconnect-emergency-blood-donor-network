# BloodConnect — Emergency Blood Donor Network

**Tagline:** Every Drop Counts. Every Second Matters.  
**Repository:** `bloodconnect-emergency-blood-donor-network`  
**Student:** Saurabh Mukherjee (`BT240114CS`) — B.Tech 5th Semester Full-Stack Project with AI Integration

---

## Project Overview

BloodConnect is a full-stack emergency healthcare coordination platform connecting voluntary blood donors, patients, verified hospitals, and platform administrators using medically reviewed blood-component compatibility rules, geospatial distance matching, real-time notifications, consent-based privacy protection, and an AI Blood Request Assistant.

---

## Key Features & Functional Modules

1. **Authentication & User Management:** Registration, login, `bcryptjs` password hashing, JWT sessions, logout, forgot/reset password workflow, role-based access control (`donor`, `patient`, `hospital`, `admin`), profile & password updates.
2. **Donor Management:** Donor onboarding, blood group/age/weight, city & GPS coordinates, availability toggle (`available` / `unavailable` / `cooldown`), last donation date, donation history.
3. **Emergency Blood Requests:** Create requests with patient info, blood component (`rbc`, `whole_blood`, `plasma`, `platelets`), units, urgency, hospital location, status lifecycle, cancellation/deletion.
4. **Smart Donor Matching:** Component-aware compatibility rules (distinguishing RBC vs. Plasma vs. Whole Blood), 56-day baseline interval readiness, availability filter, Haversine distance ranking, and Leaflet/OpenStreetMap visualization.
5. **Notification System:** In-app notification center, Socket.IO real-time updates, unread tracking, optional Nodemailer SMTP delivery, SMS/Push readiness metadata.
6. **Hospital Management:** Hospital registration with license number, admin verification workflow, institutional profile, request monitoring, and donor response tracking.
7. **Admin Dashboard:** Recharts analytics (blood group distribution & 6-month donation/request trends), user/donor verification, hospital verification, request moderation, suspicious account suspension, and audit logs.
8. **AI-Powered Blood Request Assistant:** Request completeness analyzer, workflow guidance, and urgency classification for human review—using Gemini/OpenAI when API credentials are configured, with a deterministic rule-based fallback for local demonstrations.

---

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router v7, Lucide React, Recharts, Leaflet (OpenStreetMap), Socket.IO Client, Axios
- **Backend:** Node.js, Express.js, `@supabase/supabase-js`, Socket.IO, Zod, Helmet, Express Rate Limit, Nodemailer
- **Database:** Supabase PostgreSQL (`supabase/migrations/001_initial_schema.sql`; `@electric-sql/pglite` for zero-setup local tests/demo)
- **Authentication & Security:** JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (RBAC), CORS allowlist, PostgreSQL Row Level Security (RLS)
- **Live Cloud Deployment:**
  - **Frontend (Vercel):** https://bloodconnect-gold.vercel.app
  - **Backend API (Render):** https://bloodconnect-api-n8vn.onrender.com
  - **Database:** Supabase PostgreSQL (`supabase/migrations/001_initial_schema.sql`)

---

## Documentation Links

- [College Project Submission Report](docs/COLLEGE_SUBMISSION_REPORT.md)
- [Architecture, API Summary & Routes](docs/ARCHITECTURE.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Database Design & ER Diagram](docs/DATABASE_DESIGN.md)
- [Production Deployment Guide (Supabase + Render + Vercel)](docs/DEPLOYMENT.md)
- [Test Plan & Executed Cases (TC00–TC15)](docs/TEST_PLAN.md)
- [AI Usage Log](docs/AI_USAGE_LOG.md)

---

## Installation & Localhost Setup

### 1. Environment Variables
Copy `server/.env.example` to `server/.env` and configure:
```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
JWT_SECRET=replace_with_strong_32_char_random_secret
# Optional AI Key (rule-based fallback works automatically when blank)
AI_PROVIDER=gemini
AI_API_KEY=
```

### 2. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Run Locally (`http://localhost:5173` & `http://localhost:5000`)
With a Supabase PostgreSQL project (after running `supabase/migrations/001_initial_schema.sql`):
```bash
npm run seed   # optional demo dataset
npm run dev
```
Or without external Supabase credentials (embedded PostgreSQL via PGlite + Nagpur demo dataset):
```bash
npm run dev:demo
```

### 4. Run Tests & Production Build
```bash
npm --prefix server test
npm run build
```

---

## Key Routes & Modules

| Page / Module | Route | Description |
|---|---|---|
| **Landing Page & Compatibility Checker** | `/` | Live emergency request metrics, RBC vs. Plasma compatibility tool, and clinical notice |
| **Smart Donor Discovery Map** | `/donors` | Interactive Leaflet + OpenStreetMap donor search, quick city filters, safety reporting modal, and Nagpur blood banks |
| **Hospital & Blood Bank Directory** | `/hospitals` | Public directory of verified network hospitals and GMCH, IGGMC, and AIIMS Nagpur centers |
| **Emergency Blood Requests Feed** | `/requests` | Live emergency command feed with urgency badges, response indicators, and active map pins |
| **AI Blood Request Assistant** | `/ai-assistant` | Request completeness analyzer, workflow chat, and human-review urgency classification |
| **Contact & Admin Support Inbox** | `/support` | Public/auth support desk form plus administrator ticket resolution (`open` / `resolved`) |
| **Admin Analytics Console** | `/admin` | Recharts blood group distribution, monthly activity chart, user/hospital verification, and audit logs |

---

## Clinical & Privacy Safeguards

- **Privacy-by-Default:** Donor phone numbers, emails, and street addresses are hidden from public searches and revealed only upon explicit donor consent when accepting a request.
- **Medical Disclaimer:** BloodConnect and its AI Assistant are coordination tools only. They do not diagnose patients, certify medical eligibility, or replace certified blood bank screening, TTI testing, or crossmatching.
