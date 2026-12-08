# BloodConnect — Emergency Blood Donor Network
## B.Tech 5th Semester Project Submission Report

- **Student Name:** Saurabh Mukherjee
- **Roll / Enrollment ID:** `BT240114CS`
- **Academic Term:** B.Tech 5th Semester — Full-Stack Web Development with AI Integration
- **Source Repository:** https://github.com/Bapibro/bloodconnect-emergency-blood-donor-network
- **Live Frontend URL (Vercel):** https://bloodconnect-gold.vercel.app
- **Live Backend API URL (Render):** https://bloodconnect-api-n8vn.onrender.com (`GET /api/health`)
- **Cloud Database:** Supabase PostgreSQL (`supabase/migrations/001_initial_schema.sql`)

---

## 1. Abstract & Problem Statement

During acute medical emergencies, patients and hospital staff frequently rely on fragmented social media broadcasts and manual phone chains to locate compatible blood donors. Those ad-hoc workflows suffer from three major failures: (1) incompatible donor matching when blood components such as Red Blood Cells (RBC) vs. Fresh Frozen Plasma (FFP) are confused, (2) lack of donor readiness/interval filtering and geographic proximity ranking, and (3) unnecessary exposure of donors' private phone numbers and home addresses to public viewers.

**BloodConnect** addresses these challenges with a centralized, role-based emergency blood coordination platform built with React, Node.js/Express, Socket.IO, and Supabase PostgreSQL. It enforces component-specific ABO/Rh compatibility rules, evaluates the standard 56-day baseline inter-donation interval, ranks nearby compatible donors using Haversine distance, reveals donor contact details strictly upon explicit consent, and includes an AI Blood Request Assistant bounded by non-medical clinical safety guardrails.

---

## 2. Project Objectives & Scope

1. Provide frictionless onboarding and role-based workspaces for **Donors**, **Patients / Requesters**, **Hospitals**, and **Administrators**.
2. Enforce accurate, medically distinct compatibility tables across **Red Blood Cells (`rbc`)**, **Whole Blood (`whole_blood`)**, **Fresh Frozen Plasma (`plasma`)**, and **Platelets (`platelets`)**.
3. Protect donor privacy by masking contact information (`phone`, `email`, `address`) in public searches and sharing it with a requester only when `consentToShareContact: true` is granted upon request acceptance.
4. Offer real-time emergency request broadcasting and acceptance alerts via **Socket.IO** and an in-app **Notification Center**.
5. Provide interactive geospatial visualization via **Leaflet + OpenStreetMap**, localized for **Nagpur, Maharashtra (`21.1458, 79.0882`)** alongside verified reference contacts for **GMCH Nagpur**, **IGGMC (Mayo Hospital)**, and **AIIMS Nagpur**.
6. Assist non-technical requesters using an **AI Blood Request Assistant** (supporting optional Gemini/OpenAI API keys with deterministic rule-based fallback) to detect missing fields and suggest human-review urgency without crossing medical diagnosis boundaries.

---

## 3. System Architecture & Technology Stack

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (Vercel · React 18 + Vite 7 + Tailwind CSS)"]
    Routes["25 App Routes & Role Guards (ProtectedRoute)"]
    Map["Leaflet + OpenStreetMap Donor & Hospital Maps"]
    Analytics["Recharts Admin Analytics"]
    Auth["AuthContext (JWT + Socket.IO Client)"]
  end

  subgraph Backend["Backend API (Render · Node.js + Express + Socket.IO)"]
    Security["Helmet + CORS Allowlist + Express Rate Limit + Zod + JWT RBAC"]
    API["REST Controllers (12 Route Modules)"]
    Engine["Compatibility Matrix + Haversine Ranker + AI Assistant + Audit Logger"]
    DB["Supabase Service Client / PGlite Test Adapter"]
  end

  subgraph Data["Cloud Persistence & External Services"]
    PG[("Supabase PostgreSQL\n10 Normalized Tables + RLS")]
    OSM["OpenStreetMap Tile Servers"]
    AI["Gemini / OpenAI (Optional) + Deterministic Fallback"]
  end

  Routes --> Auth
  Routes --> Map
  Routes --> Analytics
  Auth <-->|"HTTPS REST + WebSocket"| Security
  Security --> API --> Engine --> DB
  DB <-->|"SUPABASE_SERVICE_ROLE_KEY"| PG
  Map --> OSM
  Engine -.->|"AI_API_KEY"| AI
```

### Stack Justification
- **Frontend:** React 18 + Vite 7 (manual Rollup chunk splitting for `vendor-react`, `vendor-charts`, `vendor-maps`) + Tailwind CSS v3 + React Router v7 + Axios.
- **Backend:** Node.js (ESM) + Express.js + Zod request validation + `bcryptjs` password hashing + `jsonwebtoken` + Socket.IO + Helmet + Express Rate Limit.
- **Database:** Supabase PostgreSQL using normalized relational tables, `CHECK` constraints, `UNIQUE` indexes, `ON DELETE CASCADE` relationships, `updated_at` triggers, and Row Level Security (`RLS`). `@electric-sql/pglite` executes the exact same `001_initial_schema.sql` migration locally during automated tests without requiring live cloud credentials.

---

## 4. Database Schema & ER Diagram

All 10 tables are defined in [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql) with **33 indexes**, **9 `updated_at` triggers**, and **RLS enabled on every table**.

```mermaid
erDiagram
  USERS ||--o| DONOR_PROFILES : "1:1"
  USERS ||--o| PATIENT_PROFILES : "1:1"
  USERS ||--o| HOSPITALS : "1:1"
  USERS ||--o{ BLOOD_REQUESTS : "creates"
  HOSPITALS ||--o{ BLOOD_REQUESTS : "optional ref"
  BLOOD_REQUESTS ||--o{ REQUEST_RESPONSES : "has"
  USERS ||--o{ REQUEST_RESPONSES : "responds"
  USERS ||--o{ DONATION_RECORDS : "logs"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ ADMIN_LOGS : "audits"
  USERS ||--o{ SUPPORT_TICKETS : "submits"
```

### Key Tables Summary
- `users`: Core identity, hashed password, RBAC role (`donor`, `patient`, `hospital`, `admin`), suspension flags, report counters (`reported_count`, `report_notes JSONB`), and password reset hashes.
- `donor_profiles` & `patient_profiles`: Role-specific medical & location metadata with age (`18–65`) and weight (`40–250 kg`) constraints.
- `hospitals`: License registration number (`UNIQUE`), hospital type, blood bank flag, emergency desk phone, and admin `verification_status` (`pending` | `verified` | `rejected`).
- `blood_requests` & `request_responses`: Normalized emergency requests and donor accept/decline decisions (`consent_to_share_contact` boolean per response).
- `donation_records`, `notifications`, `admin_logs`, `support_tickets`: Full auditability, cooldown tracking, alert delivery states, and support ticket lifecycle (`open` | `resolved`).

---

## 5. Core Engineering Modules & Algorithms

1. **Component-Specific Compatibility Engine (`server/src/utils/bloodCompatibility.js`):**
   - `rbc`: Evaluates red cell antigen compatibility (`O-` universal donor -> all 8 groups; `AB+` universal recipient).
   - `plasma`: Evaluates inverted ABO antibody compatibility (`AB+`/`AB-` universal plasma donors; `O+`/`O-` universal plasma recipients).
   - `whole_blood`: Enforces strict ABO-identical matching.
   - `platelets`: Matches ABO-identical first and compatible plasma fallback.
2. **Smart Matching & Haversine Distance Ranking (`server/src/services/matchingService.js`):**
   - Filters donors by component compatibility, availability (`available`), and 56-day baseline interval since `last_donation_date`.
   - Computes great-circle Haversine distance (`km`) from origin/city coordinates, combines compatibility score (exact group vs. compatible group), verification status, and proximity into `matchScore`, and omits `phone`, `email`, and private street address from public responses.
3. **AI Blood Request Assistant (`server/src/services/aiAssistantService.js`):**
   - `analyzeRequestDraft`: Computes a `completenessScore` (`0–100`), highlights `missingFields`, suggests an urgency level (`critical` | `urgent` | `standard`) for **human review**, and generates compatibility hints.
   - `answerAssistantQuestion`: Uses Gemini or OpenAI when `AI_API_KEY` is configured and transparently falls back to deterministic rule-based responses otherwise. Any clinical diagnosis or medical eligibility query triggers a strict `safety_guardrail` refusal directing users to licensed clinicians.

---

## 6. Security, Privacy & Governance Controls

- **Password Security:** Passwords hashed via `bcryptjs` (cost factor `12` on registration/reset) and never serialized in API responses.
- **Role-Based Access Control (`authenticate`, `authorize`):** Protected endpoints strictly verify Bearer JWTs and user roles (`401` when unauthenticated, `403` when unauthorized, `403` when suspended).
- **HTTP & Network Hardening:** `helmet()` security headers, strict CORS allowlist (`FRONTEND_URL` + optional Vercel previews), `express-rate-limit` (`500` requests/15 min globally, `60` requests/15 min on `/api/auth`), and Zod input validation (`validateBody`).
- **Administrator Governance:** Admins verify/reject hospitals and donors, suspend or clear reports on flagged accounts, moderate request statuses, resolve/reopen support tickets (`PATCH /api/support/:id`), and review immutable `admin_logs`.

---

## 7. Testing, Build & Live Production Verification

### Automated Verification
- **Backend Suite (`npm --prefix server test`):** Executed across `compatibility_and_api.test.js`, `demo_seed_and_roles.test.js`, and `tc01_to_tc15.test.js` using `PGlite` running `001_initial_schema.sql`.
  - **Result:** **26 passed, 0 failed, 0 skipped** across `5` test suites (`TC00`–`TC15`, `PATCH /api/support/:id`, RBC/Plasma/Whole Blood compatibility, privacy projection, PostgreSQL `CHECK` & `DELETE` cascade, forgot-password, and AI safety guardrails).
- **Frontend Production Build (`npm run build`):** `vite build` transformed `2,127` modules in `5.65s` with chunk splitting (`vendor-maps`, `vendor-react`, `vendor-charts`) and zero bundle-size warnings.

### Live Production Deployment & E2E Checks
- **Git Commit:** `8482455` deployed cleanly on both **Vercel** (`https://bloodconnect-gold.vercel.app`, Ready) and **Render** (`https://bloodconnect-api-n8vn.onrender.com`, Live `dep-dcc1d4vavr4c73et98p0`).
- **Verified Live Flows:**
  - Registration, login, logout, role redirects (`/dashboard` -> `/donor/dashboard`, `/admin`), and profile persistence (`/profile` saved across reload).
  - `/donors` smart search, city filter pills, Leaflet map z-index containment below sticky navbar, Nagpur GMCH/IGGMC/AIIMS blood bank directory, and in-UI **Report Suspicious Account** modal (`reported_count` updated in `/admin/users`).
  - `/hospitals` verified hospital & Nagpur blood bank directory with Leaflet map pins.
  - `/requests/new`, `/requests`, `/requests/:id` (`Accept & Offer Donation`, `You responded: accepted` badge persistence, inline-confirmed `Delete Request`), `/donor/dashboard`, `/patient/dashboard`, and `/notifications` live alerts.
  - `/support` ticket submission, non-admin inbox restriction, admin **Mark Resolved** / **Reopen** persisted across reload in Supabase `support_tickets` and logged in `admin_logs`.
  - `/ai-assistant`, `/forgot-password`, `/how-it-works`, `/about`, and mobile responsiveness (`390x844`).
- **Clean Database State:** All QA test accounts, tickets, requests, and QA audit logs created during production verification were surgically removed from Supabase after testing (`0` QA rows left).

---

## 8. Known Limitations & Future Scope

1. **SMTP Password-Reset Email Delivery:** While `POST /api/auth/forgot-password` generates and persists 30-minute SHA-256 reset tokens in Supabase, production (`NODE_ENV=production`) suppresses `devResetToken` and requires `SMTP_*` environment variables on Render to send reset emails to end users.
2. **Real-Time Blood Bank Inventory Sync:** Current Nagpur blood bank listings provide verified institutional contact details and external eRaktKosh links; direct API inventory integration would require institutional API partnerships.
3. **SMS / Push Notification Gateways:** Notification records persist `smsReady` and `pushReady` metadata flags in PostgreSQL, ready for future Twilio / Firebase Cloud Messaging webhook integration.

---

## 9. Conclusion

BloodConnect fulfills all functional, architectural, privacy, AI-safety, and cloud deployment requirements for an emergency blood donor coordination platform. With automated PostgreSQL-backed verification (`26/26` passing tests), zero-warning Vite production builds, verified live deployments on Vercel, Render, and Supabase, and clean documentation, the project is ready for academic evaluation and demonstration.
