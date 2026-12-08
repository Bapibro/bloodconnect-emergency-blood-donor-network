# BloodConnect — REST API Documentation

**Production Base URL (Render):** `https://bloodconnect-api-n8vn.onrender.com/api`  
**Localhost Base URL:** `http://localhost:5000/api`  
**Authentication:** Bearer JWT in `Authorization: Bearer <token>` header.

---

## 1. Health & Public Reference (`/api/health`, `/api/reference`)

### `GET /api/health`
- **Auth:** Public
- **Response (`200 OK`):** `{ "status": "ok", "service": "BloodConnect API", "environment": "production", "database": "connected", "dbEngine": "supabase-postgresql" }`

### `GET /api/reference/compatibility`
- **Auth:** Public
- **Query Params:** `bloodGroup`, `componentType` (`rbc` | `whole_blood` | `plasma` | `platelets`)

### `GET /api/reference/nagpur-blood-banks`
- **Auth:** Public
- **Description:** Returns verified public reference listings for Nagpur government blood banks (GMCH Nagpur, IGGMC / Mayo Hospital, AIIMS Nagpur).

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Auth:** Public (`role`: `'donor' | 'patient' | 'hospital'`)
- **Response (`201 Created`):** `{ "token": "...", "user": { ... }, "profile": { ... } }`

### `POST /api/auth/login`
- **Auth:** Public
- **Request Body:** `{ "email": "...", "password": "..." }`
- **Response (`200 OK`):** `{ "token": "...", "user": { ... }, "profile": { ... } }`

### `GET /api/auth/me` & `PUT /api/auth/password`
- **Auth:** Bearer JWT required

### `POST /api/auth/forgot-password` & `POST /api/auth/reset-password`
- **Auth:** Public
- **Description:** Generates a 30-minute SHA-256 hashed reset token (`devResetToken` returned only in local non-SMTP development mode) and updates password upon verification.

---

## 3. Donors (`/api/donors`)

### `GET /api/donors` (alias `/api/donors/search`)
- **Auth:** Optional JWT (privacy-protected: omits phone, email, and street address)
- **Query Params:** `bloodGroup`, `componentType`, `city`, `lat`, `lng`, `maxDistanceKm`, `onlyAvailable`

### `GET /api/donors/me/profile`, `PUT /api/donors/me/profile` (alias `PUT /api/donors/profile`), `GET /api/donors/me/dashboard`
- **Auth:** Bearer JWT (`role: donor`)

### `PATCH /api/donors/me/availability` (alias `PUT /api/donors/availability`)
- **Auth:** Bearer JWT (`role: donor`)
- **Request Body:** `{ "availabilityStatus": "available" | "unavailable" | "cooldown" }`

### `POST /api/donors/report/:userId`
- **Auth:** Bearer JWT
- **Request Body:** `{ "reason": "..." }` (minimum 5 characters; increments `reported_count` and flags donor profile at >= 3 reports)

### `GET /api/donors/:id`
- **Auth:** Optional JWT (privacy-protected summary)

---

## 4. Patients (`/api/patients`)
- `GET /api/patients/me/profile`, `PUT /api/patients/me/profile`, `GET /api/patients/me/dashboard` (`role: patient`)

---

## 5. Hospitals (`/api/hospitals`)

### `GET /api/hospitals`
- **Auth:** Public
- **Query Params:** `city`
- **Description:** Returns verified registered partner hospitals (`_id`, `hospitalName`, `hospitalType`, `emergencyDeskPhone`, `hasBloodBank`, `location`, `verificationStatus`).

### `POST /api/hospitals`, `GET /api/hospitals/me/profile` (`GET /profile`), `PUT /api/hospitals/me/profile` (`PUT /profile`), `GET /api/hospitals/me/dashboard`
- **Auth:** Bearer JWT (`role: hospital`)

---

## 6. Blood Requests (`/api/requests`) & Matching (`/api/matching`)

### `POST /api/requests`
- **Auth:** Bearer JWT (`role: patient | hospital | admin`)
- **Response (`201 Created`):** Persists request, runs smart matching, emits Socket.IO/in-app alerts to compatible nearby donors, and returns `{ request, matchedDonorCount, compatibility }`.

### `GET /api/requests`, `GET /api/requests/:id`, `GET /api/requests/mine`, `GET /api/requests/nearby`
- **Privacy Rule:** Contact phone masked from anonymous visitors; responding donor contact revealed to requester only when `consentToShareContact: true`.

### `POST /api/requests/:id/respond`
- **Auth:** Bearer JWT (`role: donor`)
- **Request Body:** `{ "decision": "accepted" | "declined", "message": "...", "consentToShareContact": true }`

### `PATCH /api/requests/:id/status` (alias `PUT /api/requests/:id/status`) & `DELETE /api/requests/:id`
- **Auth:** Bearer JWT (Request owner or `admin`)

### `POST /api/requests/:id/complete`
- **Auth:** Bearer JWT (Request owner or `admin`)
- **Description:** Records fulfilled donation unit(s), creates a `donation_records` row, and puts the donor into cooldown.

### `GET /api/matching/:requestId`
- **Auth:** Optional JWT — evaluates component-specific compatibility, 56-day interval readiness, and Haversine distance ranking.

---

## 7. Donations (`/api/donations`) & Notifications (`/api/notifications`)
- `GET /api/donations/me`, `POST /api/donations/me` (`role: donor`)
- `GET /api/notifications`, `PATCH /api/notifications/:id/read` (`PUT`), `PATCH /api/notifications/read-all`

---

## 8. Support Desk (`/api/support`)

### `POST /api/support`
- **Auth:** Public / Optional JWT
- **Request Body:** `{ "name", "email", "category", "subject", "message" }`

### `GET /api/support`
- **Auth:** Bearer JWT (`role: admin`) — lists all tickets ordered newest first.

### `PATCH /api/support/:id`
- **Auth:** Bearer JWT (`role: admin`)
- **Request Body:** `{ "status": "open" | "resolved" }` — updates ticket status and writes an entry to `admin_logs`.

---

## 9. Admin (`/api/admin`) & AI Assistant (`/api/ai`)
- **Admin (`role: admin`):**
  - `GET /api/admin/analytics` (`GET /dashboard`)
  - `GET /api/admin/users`, `PATCH /api/admin/users/:id`, `PUT /api/admin/users/:id/verify`
  - `PATCH /api/admin/donors/:id/verify`
  - `GET /api/admin/hospitals`, `PATCH /api/admin/hospitals/:id/verify`
  - `GET /api/admin/requests`, `PATCH /api/admin/requests/:id`
  - `GET /api/admin/logs`
- **AI Assistant:**
  - `POST /api/ai/assist` — Q&A guidance using Gemini/OpenAI or deterministic `rule_based_fallback`, enforcing non-medical guardrails.
  - `POST /api/ai/analyze-request` — Completeness score, missing fields, urgency classification (`critical` | `urgent` | `standard` for human review), and compatibility summary.
