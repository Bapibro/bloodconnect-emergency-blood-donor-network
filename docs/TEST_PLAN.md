# BloodConnect — Test Plan & Verified Execution Report

**Project:** BloodConnect — Emergency Blood Donor Network  
**Student:** Saurabh Mukherjee (`BT240114CS`)  
**Backend Test Runner:** Node.js Built-in Test Runner (`node --test tests/*.test.js`) + Supertest + PostgreSQL (`PGlite` executing `supabase/migrations/001_initial_schema.sql`)  
**Frontend Build Verifier:** Vite Production Bundler (`npm run build`)  
**Live Production Targets:** `https://bloodconnect-gold.vercel.app` (Vercel), `https://bloodconnect-api-n8vn.onrender.com` (Render), Supabase PostgreSQL

---

## 1. Testing Objectives & Coverage Scope

- **Functional Testing:** Registration, login, forgot/reset password, donor onboarding, request creation, status transitions, donation logging, support ticket submission & admin resolution, hospital directory, and AI assistant completeness analysis.
- **Authentication & Authorization Testing:** JWT verification, invalid password rejection, unauthenticated `401` rejections, and role-based `403` enforcement (`donor`, `patient`, `hospital`, `admin`).
- **API & Validation Testing:** Zod schema validation for blood groups, component types, duplicate email (`409`), and invalid identifiers (`400`/`404`).
- **Database Testing:** PostgreSQL schema constraints (`CHECK`, `UNIQUE`, `FOREIGN KEY`, `ON DELETE CASCADE`, `updated_at` triggers), normalized `request_responses` join table, and Supabase cloud persistence.
- **Donor Matching & Medical Rules Testing:** Verification of RBC vs. Plasma vs. Whole Blood compatibility tables and Haversine distance ranking.
- **Privacy & Security Testing:** Verification that donor phone/email/street addresses are omitted from public searches and only revealed upon explicit donor consent (`consentToShareContact: true`).
- **Live Cloud UI & Mobile Verification:** End-to-end verification across desktop and mobile (`390x844`) viewports against Vercel, Render, and Supabase.

---

## 2. Automated Backend Suite (`26/26 Passed`)

Executed via `npm --prefix server test` across `server/tests/compatibility_and_api.test.js`, `server/tests/demo_seed_and_roles.test.js`, and `server/tests/tc01_to_tc15.test.js` (`5` suites, **26 passed, 0 failed, 0 skipped**):

| Test ID | Test Description | Input / Endpoint | Expected Result | Actual Result | Pass/Fail |
|---|---|---|---|---|---|
| TC00 | Backend health & DB connection | `GET /api/health` | `200 OK` (`status: "ok"`, `database: "connected"`) | Passed (`200`, PostgreSQL connected) | **Pass** |
| TC01 | User registration | `POST /api/auth/register` (`patient`, `hospital`) | `201 Created` with JWT and created profile | Passed (`201`, profiles created) | **Pass** |
| TC02 | Duplicate email rejection | `POST /api/auth/register` duplicate email | `409 Conflict` | Passed (`409`) | **Pass** |
| TC03 | Successful login | `POST /api/auth/login` valid credentials | `200 OK` with signed JWT | Passed (`200`) | **Pass** |
| TC04 | Invalid password rejection | `POST /api/auth/login` wrong password | `401 Unauthorized` | Passed (`401`) | **Pass** |
| TC05 | Donor profile creation | `POST /api/auth/register` (`role: "donor"`, `O-`, `Nagpur`) | `201 Created` with `DonorProfile` | Passed (`201`, `O-`) | **Pass** |
| TC06 | Donor availability update | `PUT /api/donors/availability` | `200 OK`, status persisted | Passed (`200`) | **Pass** |
| TC07 | Blood request creation | `POST /api/requests` (`A+`, `rbc`, `critical`) | `201 Created` with matched donor broadcast | Passed (`201`) | **Pass** |
| TC08 | Invalid blood group rejection | `POST /api/requests` (`bloodGroup: "Z+"`) | `400 Bad Request` | Passed (`400`) | **Pass** |
| TC09 | Compatible donor matching | `GET /api/matching/:requestId` (`A+` RBC) | Includes `O-` compatible donor | Passed (`200`, `O-` included) | **Pass** |
| TC10 | Incompatible donor exclusion | `GET /api/matching/:requestId` with `B+` donor | `B+` excluded from `A+` RBC matches | Passed (`B+` excluded) | **Pass** |
| TC11 | Unauthorized access rejection | `GET /api/auth/me` without token | `401 Unauthorized` | Passed (`401`) | **Pass** |
| TC12 | Request status update | `PUT /api/requests/:id/status` -> `"Fulfilled"` | `200 OK`, `status: "Fulfilled"` | Passed (`200`) | **Pass** |
| TC13 | Notifications & mark read | `GET /api/notifications` + `PUT /api/notifications/:id/read` | Matched donor notified; `isRead: true` | Passed (`200`) | **Pass** |
| TC14 | Hospital verification | `PUT /api/admin/users/:id/verify` | `200 OK`, `verificationStatus: "verified"` | Passed (`200`) | **Pass** |
| TC15 | Admin role authorization | `GET /api/admin/dashboard` (patient vs admin) | Patient `403`; Admin `200` | Passed (`403` / `200`) | **Pass** |
| SUP-01 | Support resolution RBAC | `POST /api/support` + `PATCH /api/support/:id` (patient vs admin) | Patient `403`; Admin `200` (`status: "resolved"`) | Passed (`201` / `403` / `200`) | **Pass** |
| EXT-01 | Compatibility matrix tests | RBC vs Plasma vs Whole Blood unit tests | Inverted Plasma ABO, identical Whole Blood | Passed (`3/3` unit tests) | **Pass** |
| EXT-02 | Privacy & cascade delete | Public donor search + PostgreSQL constraints + `DELETE /api/requests/:id` | Phone/email hidden; delete returns `404` afterwards | Passed | **Pass** |
| EXT-03 | Forgot password & AI guardrails | `/forgot-password`, `/reset-password`, `/ai/analyze-request`, `/ai/assist` | Reset works; medical diagnosis triggers `safety_guardrail` | Passed | **Pass** |

---

## 3. Production Build & Live Cloud Verification Summary

- **Frontend Production Build (`npm run build`):** `vite build` transformed `2127` modules in `5.65s` with chunk splitting (`vendor-maps`, `vendor-react`, `vendor-charts`) and `0` warnings/errors.
- **Live Cloud Checks (Commits `d7c2098`, `3dd777d`, `8482455`):**
  - `/`, `/how-it-works`, `/about`, `/forgot-password`, `/ai-assistant`: Loaded cleanly (`200`, `0` console errors).
  - `/donors` & `/hospitals`: Verified Leaflet z-index stacking below sticky `Navbar`, city filters, Nagpur government blood banks (`GMCH`, `IGGMC`, `AIIMS Nagpur`), and in-UI **Report Suspicious Account** modal (`reported_count` incremented and visible in `/admin/users`).
  - `/support`: Verified public ticket submission, hidden inbox for non-admin users, admin **Mark Resolved** / **Reopen**, persistence across reload, `admin_logs` audit entries, and direct Supabase SQL inspection.
  - `/requests`, `/requests/new`, `/requests/:id`: Verified request creation, `Accept & Offer Donation` -> `You responded: accepted` persistence, live notifications on `/notifications`, and inline-confirmed **Delete Request** -> redirect to `/requests`.
  - `/dashboard`, `/donor/dashboard`, `/patient/dashboard`, `/profile`, `/donations`, `/admin`, `/admin/users`, `/admin/requests`: Verified role routing, profile save persistence across reload, and mobile `390x844` responsive drawer.
  - **Note on Known Unexercised Live Paths:** Direct browser console `fetch` for `PATCH /api/support/:id -> 403` was skipped because `evaluate` is disabled in the browser sandbox (covered by `SUP-01` in `tc01_to_tc15.test.js`); live `/hospital/dashboard` and `/hospital/profile` UI flows were verified in backend tests (`TC01`, `TC14`) and code audit without registering extra dummy hospital accounts.
