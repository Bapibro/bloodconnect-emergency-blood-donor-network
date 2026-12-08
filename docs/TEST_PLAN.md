# BloodConnect — Test Plan & Verified Execution Report

**Project:** BloodConnect — Emergency Blood Donor Network  
**Student:** Saurabh Mukherjee (`BT240114CS`)  
**Test Runner:** Node.js Built-in Test Runner (`node --test tests/*.test.js`) + Supertest + PostgreSQL (`PGlite` executing `001_initial_schema.sql`)  
**Frontend Build Verification:** Vite Production Bundler (`npm run build`)

---

## 1. Testing Objectives & Coverage Scope

- **Functional Testing:** Registration, login, forgot/reset password, donor onboarding, request creation, status transitions, donation logging, support desk, and AI assistant completeness analysis.
- **Authentication & Authorization Testing:** JWT verification, invalid password rejection, unauthenticated `401` rejections, and role-based `403` enforcement (`donor`, `patient`, `hospital`, `admin`).
- **API & Validation Testing:** Zod schema validation for blood groups, component types, duplicate email (`409`), and invalid identifiers (`400`/`404`).
- **Database Testing:** PostgreSQL schema constraints (`CHECK`, `UNIQUE`, `FOREIGN KEY`, `ON DELETE CASCADE`, `updated_at` triggers), normalized `request_responses` join table, and relational integrity.
- **Donor Matching & Medical Rules Testing:** Verification of RBC vs. Plasma vs. Whole Blood compatibility tables and Haversine distance ranking.
- **Privacy & Security Testing:** Verification that donor phone/email/street addresses are omitted from public searches and only revealed upon explicit donor consent (`consentToShareContact: true`).
- **UI Verification:** Vite production bundle compilation (`2,124+` modules, zero build errors) and localhost runtime verification.

---

## 2. Executed Test Cases (TC01–TC15 + Additional Verification)

All cases below were executed via `npm --prefix server test` (`server/tests/tc01_to_tc15.test.js`, `server/tests/compatibility_and_api.test.js`, and `server/tests/demo_seed_and_roles.test.js`). Total run result: **25 passed, 0 failed**.

| Test ID | Test Description | Input | Expected Result | Actual Result | Pass/Fail |
|---|---|---|---|---|---|
| TC00 | Backend health & DB connection | `GET /api/health` against live Express + PostgreSQL connection | `200 OK` with `status: "ok"` and `database: "connected"` | Returned `200` with `status === "ok"` and `database === "connected"` | **Pass** |
| TC01 | Successful user registration | Valid patient & hospital registration payloads to `POST /api/auth/register` | `201 Created` with JWT token and created profile | Returned `201`, valid JWT token, and created Patient/Hospital records | **Pass** |
| TC02 | Duplicate email registration rejection | Second `POST /api/auth/register` using `tc01.patient@example.com` | `409 Conflict` duplicate email rejection | Returned `409` with duplicate error message | **Pass** |
| TC03 | Successful login | `POST /api/auth/login` with registered email & valid password | `200 OK` with signed JWT token | Returned `200` and JWT token | **Pass** |
| TC04 | Invalid password rejection | `POST /api/auth/login` with `WrongPassword!` | `401 Unauthorized` | Returned `401` (`Invalid email or password.`) | **Pass** |
| TC05 | Donor profile creation | `POST /api/auth/register` with `role: "donor"`, `bloodGroup: "O-"`, `age: 26`, `city: "Nagpur"` | `201 Created` with `DonorProfile` attached | Returned `201` with `profile.bloodGroup === "O-"` | **Pass** |
| TC06 | Donor availability update | `PUT /api/donors/availability` toggling `"unavailable"` then `"available"` | `200 OK` and updated `availabilityStatus` persisted | Returned `200`, updated status persisted cleanly | **Pass** |
| TC07 | Blood request creation | `POST /api/requests` by authenticated patient for `A+` (`rbc`, 2 units, `critical`) | `201 Created` with request `_id` and donor match broadcast | Returned `201` with created request `_id` | **Pass** |
| TC08 | Invalid blood group rejection | `POST /api/requests` with `bloodGroup: "Z+"` | `400 Bad Request` validation error | Returned `400` validation failure | **Pass** |
| TC09 | Compatible donor matching | `GET /api/matching/:requestId` for `A+` RBC request | Includes compatible `O-` donor in matched list | Returned `200` containing `O-` donor | **Pass** |
| TC10 | Incompatible donor exclusion | `GET /api/matching/:requestId` with registered `B+` donor in same city | `B+` donor excluded from `A+` RBC matches | `B+` donor excluded (`includes('B+') === false`) | **Pass** |
| TC11 | Unauthorized API access rejection | `GET /api/auth/me` without `Authorization` header | `401 Unauthorized` | Returned `401` | **Pass** |
| TC12 | Request status update | `PUT /api/requests/:id/status` with `{ "status": "Fulfilled" }` | `200 OK` and status updated to `"Fulfilled"` | Returned `200` with `status === "Fulfilled"` | **Pass** |
| TC13 | Notification creation & mark read | `GET /api/notifications` for matched donor then `PUT /api/notifications/:id/read` | Matched donor has notification; mark-read sets `isRead: true` | Returned notification (`>=1`) and `isRead === true` | **Pass** |
| TC14 | Hospital verification | `PUT /api/admin/users/:id/verify` by admin on registered hospital user | `200 OK` and hospital `verificationStatus === "verified"` | Returned `200` with `verificationStatus === "verified"` | **Pass** |
| TC15 | Admin role authorization | `GET /api/admin/dashboard` with patient JWT vs. admin JWT | Patient receives `403 Forbidden`; Admin receives `200 OK` | Patient got `403`; Admin got `200` | **Pass** |

### Additional Automated Verification Executed
- **RBC vs. Plasma vs. Whole Blood Compatibility Unit Tests:** Verified `O-` is excluded for `AB+` plasma recipients (inverted ABO rule) and `O-` is excluded for `A+` whole blood (ABO-identical rule). (**Pass**)
- **Privacy Protection:** Verified `GET /api/donors/search` omits `phone` and `email` (`undefined`) and sets `privacyProtected: true`. (**Pass**)
- **PostgreSQL Schema Constraints & DELETE Persistence:** Verified PostgreSQL `CHECK` constraint rejects donor `age < 18`, donor donation logging persists across queries, and `DELETE /api/requests/:id` deletes request and returns `404` afterwards. (**Pass**)
- **Forgot Password Workflow & AI Assistant Guardrails:** Verified token generation/reset flow (`POST /api/auth/forgot-password` + `/reset-password`), AI draft completeness & urgency classification (`critical`), and medical diagnosis guardrail (`mode: "safety_guardrail"`). (**Pass**)
