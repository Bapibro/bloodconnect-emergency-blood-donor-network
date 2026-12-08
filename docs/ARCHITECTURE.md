# BloodConnect — System Architecture & Implementation

**Tagline:** Every Drop Counts. Every Second Matters.  
**Live Frontend (Vercel):** https://bloodconnect-gold.vercel.app  
**Live Backend API (Render):** https://bloodconnect-api-n8vn.onrender.com  
**Database (Supabase PostgreSQL):** [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql)

---

## 1. System Architecture Overview

BloodConnect uses a decoupled client-server architecture deployed across Vercel (React SPA), Render (Express + Socket.IO API), and Supabase (managed PostgreSQL with Row Level Security):

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (Vercel · React 18 + Vite + Tailwind)"]
    UI["Pages & Role Dashboards (25 Routes)"]
    Map["Leaflet + OpenStreetMap (Nagpur Default)"]
    Charts["Recharts Analytics"]
    AuthCtx["AuthContext (JWT + Socket.IO Client)"]
  end

  subgraph Server["Backend API (Render · Node.js + Express + Socket.IO)"]
    MW["Helmet + CORS + Rate Limiter + Zod + RBAC JWT"]
    Routes["REST Routes (/api/auth, donors, patients, hospitals, requests, donations, notifications, matching, admin, support, ai, reference)"]
    Services["Services: Matching Engine, Compatibility Matrix, AI Assistant, Audit Log, Socket.IO"]
    DBClient["Supabase JS Client / PGlite Adapter (Tests & Dev Demo)"]
  end

  subgraph Cloud["Managed Services & External Tiles"]
    Supabase[("Supabase PostgreSQL\n10 Normalized Tables + RLS")]
    OSM["OpenStreetMap Tile CDN"]
    LLM["Optional Gemini / OpenAI API\n(Rule-Based Fallback Built In)"]
    SMTP["Optional SMTP Mailer\n(Nodemailer)"]
  end

  UI --> AuthCtx
  UI --> Map
  UI --> Charts
  AuthCtx <-->|"HTTPS JSON + WebSocket / Polling"| MW
  MW --> Routes --> Services --> DBClient
  DBClient <-->|"Service Role Key (Server-Side Only)"| Supabase
  Map --> OSM
  Services -.->|"Optional Key"| LLM
  Services -.->|"Optional SMTP"| SMTP
```

### Technology Stack
- **Frontend (`client/`):** React 18, Vite 7 (manual vendor chunk splitting for `react`, `recharts`, `leaflet`), Tailwind CSS v3, React Router v7, Lucide React, Recharts, Leaflet (`leaflet`), Socket.IO Client, Axios.
- **Backend (`server/`):** Node.js (ESM), Express.js, `@supabase/supabase-js`, `@electric-sql/pglite` (in-process PostgreSQL test/demo adapter), JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `zod`, `socket.io`, `nodemailer`.
- **Database:** Supabase PostgreSQL (`10` relational tables, `33` indexes, `9` `updated_at` triggers, RLS enabled across all tables).

---

## 2. Security, Privacy & Clinical Safety Principles

1. **Privacy-by-Default Contact Sharing:** Donor phone numbers, emails, and street addresses are omitted from public searches (`GET /api/donors/search`, `GET /api/matching/:requestId`). Contact details are revealed only when:
   - A donor explicitly accepts a blood request and sets `consentToShareContact: true`, OR
   - The user views their own profile, OR
   - An authenticated Administrator inspects accounts for safety/verification.
2. **Component-Aware Medical Compatibility Rules:**
   - **Red Blood Cells (RBC):** `O-` is the universal RBC donor; `AB+` is the universal RBC recipient.
   - **Fresh Frozen Plasma (FFP / Plasma):** Inverted ABO rules (`AB+` / `AB-` universal plasma donors; `O+` / `O-` universal plasma recipients).
   - **Whole Blood:** Strict ABO-identical matching (same-group Rh preference).
   - **Platelets:** ABO-identical preferred with compatible plasma fallback rules.
3. **Clinical Boundary & Non-Medical AI Guardrail:** Registration and availability indicate self-reported willingness only. Both the UI and `aiAssistantService.js` enforce strict non-medical boundaries and never diagnose patients or certify clinical donor eligibility.

---

## 3. Backend API Modules

- `GET /api/health` — Live server & PostgreSQL connectivity check
- `GET /api/reference/compatibility` & `GET /api/reference/nagpur-blood-banks` — Component compatibility summary and verified Nagpur government blood bank references (GMCH, IGGMC, AIIMS Nagpur)
- **Auth (`/api/auth`):** `POST /register`, `POST /login`, `GET /me`, `PUT /password`, `POST /forgot-password`, `POST /reset-password`
- **Donors (`/api/donors`):** `GET /` & `GET /search`, `GET /me/profile`, `PUT /me/profile` (`PUT /profile`), `PATCH /me/availability` (`PUT /availability`), `GET /me/dashboard`, `POST /report/:userId`, `GET /:id`
- **Patients (`/api/patients`):** `GET /me/profile`, `PUT /me/profile`, `GET /me/dashboard`
- **Hospitals (`/api/hospitals`):** `GET /` (public verified hospital directory), `POST /`, `GET /me/profile` (`GET /profile`), `PUT /me/profile` (`PUT /profile`), `GET /me/dashboard`
- **Blood Requests (`/api/requests`):** `POST /`, `GET /`, `GET /mine`, `GET /nearby`, `GET /:id`, `POST /:id/respond`, `PATCH /:id/status` (`PUT /:id/status`), `DELETE /:id`, `POST /:id/complete`
- **Matching (`/api/matching`):** `GET /:requestId`
- **Donations (`/api/donations`):** `GET /me`, `POST /me`
- **Notifications (`/api/notifications`):** `GET /`, `PATCH /:id/read` (`PUT /:id/read`), `PATCH /read-all`
- **Support (`/api/support`):** `POST /`, `GET /` (admin), `PATCH /:id` (admin status `'open' | 'resolved'`)
- **Admin (`/api/admin`):** `GET /analytics` (`GET /dashboard`), `GET /users`, `PATCH /users/:id`, `PUT /users/:id/verify`, `PATCH /donors/:id/verify`, `GET /hospitals`, `PATCH /hospitals/:id/verify`, `GET /requests`, `PATCH /requests/:id`, `GET /logs`
- **AI Assistant (`/api/ai`):** `POST /assist`, `POST /analyze-request`

---

## 4. Frontend Routes (25 Pages & Role Redirects)

### Public Routes
1. `/` — Landing Page & Live Component Compatibility Checker (`LandingPage`)
2. `/about` — About BloodConnect (`AboutPage`)
3. `/how-it-works` — How It Works (`HowItWorksPage`)
4. `/register/donor` — Donor Onboarding (`DonorRegistrationPage`)
5. `/register` — Patient / Hospital Registration (`UserRegistrationPage`)
6. `/login` — Sign In (`LoginPage`)
7. `/forgot-password` — Forgot & Reset Password (`ForgotPasswordPage`)
8. `/donors` — Find Compatible Donors + Interactive Leaflet Map (`FindDonorsPage`)
9. `/hospitals` — Verified Hospital & Nagpur Blood Bank Directory (`HospitalsDirectoryPage`)
10. `/requests` — Emergency Blood Requests Feed (`EmergencyRequestsPage`)
11. `/requests/:id` — Request Details, Compatibility & Donor Response (`RequestDetailsPage`)
12. `/ai-assistant` — AI Blood Request Assistant (`AIAssistantPage`)
13. `/support` — Contact Form & Admin Support Inbox (`SupportPage`)

### Authenticated & Role-Protected Routes
14. `/dashboard` — Role-Based Dashboard Redirect (`donor` / `patient` / `hospital` / `admin`)
15. `/donor/dashboard` — Donor Workspace (`DonorDashboardPage`)
16. `/donations` — Donor Donation History & External Log (`DonationHistoryPage`)
17. `/patient/dashboard` — Patient / Requester Workspace (`PatientDashboardPage`)
18. `/hospital/dashboard` — Hospital Console (`HospitalDashboardPage`)
19. `/hospital/profile` — Hospital Institutional Profile (`HospitalProfilePage`)
20. `/requests/new` — Create Emergency Blood Request (`CreateRequestPage` — `patient | hospital | admin`)
21. `/notifications` — Real-Time Notification Center (`NotificationCenterPage`)
22. `/profile` — User Profile & Password Settings (`UserProfilePage`)
23. `/admin` — Admin Analytics & Audit Dashboard (`AdminDashboardPage`)
24. `/admin/users` — User, Donor & Hospital Verification Management (`UserManagementPage`)
25. `/admin/requests` — Emergency Request Moderation (`RequestManagementPage`)
