# BloodConnect — REST API Documentation

**Base URL (Localhost):** `http://localhost:5000/api`  
**Authentication:** Bearer JWT in `Authorization: Bearer <token>` header.

---

## 1. Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Auth:** Public
- **Request Body:**
```json
{
  "name": "Aarav Mehta",
  "email": "aarav@example.com",
  "password": "Password@123",
  "phone": "+91-98111-10101",
  "role": "donor",
  "age": 26,
  "weightKg": 72,
  "bloodGroup": "O-",
  "city": "New Delhi",
  "area": "Saket"
}
```
- **Response (`201 Created`):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "_id": "...", "name": "Aarav Mehta", "email": "aarav@example.com", "role": "donor" },
  "profile": { "_id": "...", "bloodGroup": "O-", "availabilityStatus": "available" }
}
```

### `POST /api/auth/login`
- **Auth:** Public
- **Request Body:** `{ "email": "aarav@example.com", "password": "Password@123" }`
- **Response (`200 OK`):** `{ "token": "...", "user": { ... }, "profile": { ... } }`

### `GET /api/auth/me`
- **Auth:** Bearer JWT required
- **Response (`200 OK`):** Current user record and role-specific profile.

### `POST /api/auth/forgot-password` & `POST /api/auth/reset-password`
- **Auth:** Public
- **Description:** Generates a 30-minute SHA-256 hashed reset token (`devResetToken` returned only in local non-SMTP development mode) and updates password upon verification.

---

## 2. Donors (`/api/donors`)

### `GET /api/donors` (alias `/api/donors/search`)
- **Auth:** Optional JWT (privacy-protected: omits phone, email, and street address)
- **Query Params:** `bloodGroup`, `componentType` (`rbc` | `whole_blood` | `plasma` | `platelets`), `city`, `lat`, `lng`, `maxDistanceKm`, `onlyAvailable`
- **Response (`200 OK`):**
```json
{
  "compatibility": {
    "recipientBloodGroup": "A+",
    "componentType": "rbc",
    "compatibleDonorGroups": ["O-", "O+", "A-", "A+"]
  },
  "totalMatched": 2,
  "donors": [
    {
      "_id": "...",
      "name": "Aarav Mehta",
      "bloodGroup": "O-",
      "matchType": "Compatible Group",
      "distanceKm": 7.4,
      "availabilityStatus": "available",
      "privacyProtected": true
    }
  ]
}
```

### `GET /api/donors/:id`
- **Auth:** Optional JWT (privacy-protected summary)

### `PUT /api/donors/availability` (alias `PATCH /api/donors/me/availability`)
- **Auth:** Bearer JWT (`role: donor`)
- **Request Body:** `{ "availabilityStatus": "available" | "unavailable" | "cooldown" }`

### `PUT /api/donors/profile` (alias `PUT /api/donors/me/profile`)
- **Auth:** Bearer JWT (`role: donor`)
- **Description:** Updates donor age, weight, blood group, location, contact preferences, and notes.

---

## 3. Blood Requests (`/api/requests`)

### `POST /api/requests`
- **Auth:** Bearer JWT (`role: patient | hospital | admin`)
- **Request Body:**
```json
{
  "patientName": "Rohan Verma",
  "bloodGroup": "A+",
  "componentType": "rbc",
  "unitsRequired": 2,
  "hospitalName": "AIIMS Trauma Center",
  "hospitalAddress": "Ansari Nagar East",
  "city": "New Delhi",
  "requiredByDate": "2026-12-08",
  "urgencyLevel": "critical",
  "contactName": "Dr. Kapoor",
  "contactPhone": "+91-11-26590000"
}
```
- **Response (`201 Created`):** Creates request, runs smart matching, sends notifications to compatible donors, and returns `{ request, matchedDonorCount, compatibility }`.

### `GET /api/requests` & `GET /api/requests/:id`
- **Auth:** Optional JWT (contact phone masked from anonymous visitors; responding donor contact revealed to requester only when `consentToShareContact: true`).

### `PUT /api/requests/:id/status` (alias `PATCH /api/requests/:id/status`)
- **Auth:** Bearer JWT (Request owner or `admin`)
- **Request Body:** `{ "status": "Pending" | "Matching Donors" | "Donor Responded" | "Fulfilled" | "Cancelled" | "Expired" }`

### `DELETE /api/requests/:id`
- **Auth:** Bearer JWT (Request owner or `admin`)

### `POST /api/requests/:id/respond`
- **Auth:** Bearer JWT (`role: donor`)
- **Request Body:** `{ "decision": "accepted" | "declined", "message": "...", "consentToShareContact": true }`

---

## 4. Matching (`/api/matching`)

### `GET /api/matching/:requestId`
- **Auth:** Optional JWT
- **Description:** Evaluates component-specific compatibility, 56-day donation interval readiness, and Haversine distance ranking for a saved `BloodRequest`.

---

## 5. Notifications (`/api/notifications`)

### `GET /api/notifications`
- **Auth:** Bearer JWT
- **Response (`200 OK`):** `{ "notifications": [...], "unreadCount": 2 }`

### `PUT /api/notifications/:id/read` (alias `PATCH /api/notifications/:id/read`)
- **Auth:** Bearer JWT

---

## 6. Hospitals (`/api/hospitals`)

### `POST /api/hospitals`
- **Auth:** Bearer JWT (`role: hospital`)
- **Description:** Creates or updates the authenticated hospital's institutional profile.

### `GET /api/hospitals/profile` (alias `GET /api/hospitals/me/profile`)
- **Auth:** Bearer JWT (`role: hospital`)

---

## 7. Admin (`/api/admin`)

### `GET /api/admin/dashboard` (alias `GET /api/admin/analytics`)
- **Auth:** Bearer JWT (`role: admin`)
- **Response (`200 OK`):** Platform totals, blood group distribution, and 6-month donation/request activity series.

### `GET /api/admin/users`
- **Auth:** Bearer JWT (`role: admin`)

### `PUT /api/admin/users/:id/verify`
- **Auth:** Bearer JWT (`role: admin`)
- **Request Body:** `{ "verificationStatus": "verified" | "pending" | "rejected" | "flagged" }`

---

## 8. AI Blood Request Assistant (`/api/ai`)

### `POST /api/ai/assist`
- **Auth:** Optional JWT
- **Request Body:** `{ "question": "What information is required to create a blood request?", "draft": null }`
- **Response (`200 OK`):** Uses Gemini/OpenAI when API credentials exist in `server/.env`, or deterministic `rule_based_fallback` otherwise. Enforces non-medical safety boundaries.

### `POST /api/ai/analyze-request`
- **Auth:** Optional JWT
- **Request Body:** `{ "draft": { "patientName": "...", "bloodGroup": "A+", ... } }`
- **Response (`200 OK`):** Returns `completenessScore`, `missingFields`, `urgencyClassification` (`critical` / `urgent` / `standard` for human review), and `compatibilityHint`.
