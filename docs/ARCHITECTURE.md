# BloodConnect — Architecture, Database Schema & Implementation Plan

**Tagline:** Every Drop Counts. Every Second Matters.

## 1. System Architecture

BloodConnect uses a clean monorepo layout with separated `client/` and `server/` packages:

- **Frontend (`client/`)**: React 18 + Vite + Tailwind CSS v3 + React Router v6 + Lucide React + Recharts + Leaflet (`leaflet` / `react-leaflet`) + Socket.IO Client + Axios.
- **Backend (`server/`)**: Node.js + Express.js + Mongoose (MongoDB) + JWT (`jsonwebtoken`) + `bcryptjs` + `helmet` + `cors` + `express-rate-limit` + `zod` validation + `socket.io` + `nodemailer` (optional SMTP transport with safe console/DB fallback).
- **Database**: MongoDB via Mongoose ODM, with `MONGODB_URI` configured via `.env` and an optional `USE_MEMORY_DB=true` development mode using `mongodb-memory-server` for zero-setup local testing and automated verification.

### Security, Privacy & Medical Safety Principles
1. **Privacy-by-Default Contact Sharing**: Donor phone numbers, emails, and exact street addresses are NEVER returned in public or unconsented search results. Contact details are revealed only when:
   - A donor explicitly accepts a blood request and consents to share contact details with that requester/hospital (`contactSharedWith`), OR
   - The user is viewing their own profile, OR
   - An authenticated Administrator is reviewing an account for safety/verification.
2. **Medical Compatibility Separation**:
   - **Red Blood Cells (RBC / Whole Blood)**: `O-` is the universal RBC donor; `AB+` is the universal RBC recipient.
   - **Fresh Frozen Plasma (FFP / Plasma)**: `AB+`/`AB-` are universal plasma donors (no anti-A/anti-B antibodies); `O+`/`O-` are universal plasma recipients. (Rh matching is secondary for plasma; ABO compatibility is strictly inverted relative to RBCs.)
   - **Platelets**: Prefer ABO-identical; fallback rules documented and computed distinctly from RBCs.
3. **Clinical Disclaimer**: Registration and availability indicate self-reported willingness only. BloodConnect prominently notes across donor profiles, matching views, and request flows that it does **not** certify medical eligibility or replace clinical screening, TTI testing, blood typing, or crossmatching by a licensed blood bank.

---

## 2. Database Schema (Mongoose Models)

1. **`User`** (`users`)
   - `name`, `email` (unique, indexed), `passwordHash` (select: false), `phone`, `role` (`donor` | `patient` | `hospital` | `admin`), `isActive`, `isSuspended`, `reportedCount`, `reportReason`, `lastLoginAt`, timestamps.
2. **`DonorProfile`** (`donorprofiles`)
   - `user` (ref `User`, unique, indexed), `age` (18–65), `weightKg`, `bloodGroup` (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, indexed), `availabilityStatus` (`available` | `unavailable` | `cooldown`), `verificationStatus` (`pending` | `verified` | `flagged`), `lastDonationDate`, `totalDonations`, `medicalNotes`, `contactPreferences` (`{ allowPhone, allowEmail, allowInApp }`), `location` (`{ address, area, city, state, coordinates: { type: 'Point', coordinates: [lng, lat] } }`), `2dsphere` geospatial index + compound `{ bloodGroup, availabilityStatus, 'location.city' }`.
3. **`PatientProfile`** (`patientprofiles`)
   - `user` (ref `User`, unique, indexed), `dateOfBirth`, `bloodGroup`, `emergencyContactName`, `emergencyContactPhone`, `location` (`{ address, area, city, state, coordinates }`), `medicalConditionNotes`, timestamps.
4. **`Hospital`** (`hospitals`)
   - `user` (ref `User`, unique, indexed), `hospitalName`, `registrationNumber` (unique), `licenseDocumentRef`, `hospitalType` (`government` | `private` | `blood_bank` | `clinic`), `verificationStatus` (`pending` | `verified` | `rejected`, indexed), `verifiedBy` (ref `User`), `verifiedAt`, `contactEmail`, `contactPhone`, `emergencyDeskPhone`, `hasBloodBank`, `location` (`{ address, area, city, state, coordinates: GeoJSON Point }`), `2dsphere` index, timestamps.
5. **`BloodRequest`** (`bloodrequests`)
   - `requester` (ref `User`, indexed), `requesterRole` (`patient` | `hospital`), `hospitalRef` (ref `Hospital`), `patientName`, `bloodGroup` (indexed), `componentType` (`rbc` | `whole_blood` | `plasma` | `platelets`), `unitsRequired`, `unitsFulfilled`, `hospitalName`, `hospitalAddress`, `city` (indexed), `location` (`GeoJSON Point`), `requiredByDate` (indexed), `urgencyLevel` (`critical` | `urgent` | `standard`, indexed), `contactName`, `contactPhone`, `additionalInstructions`, `status` (`Pending` | `Matching Donors` | `Donor Responded` | `Fulfilled` | `Cancelled` | `Expired`, indexed), `responses` (`[{ donor, donorProfile, status: 'pending'|'accepted'|'declined'|'completed', message, consentToShareContact, respondedAt }]`), `notifiedDonorCount`, `expiresAt`, timestamps.
6. **`DonationRecord`** (`donationrecords`)
   - `donor` (ref `User`, indexed), `donorProfile` (ref `DonorProfile`), `bloodRequest` (ref `BloodRequest`), `hospitalName`, `city`, `bloodGroup`, `componentType`, `unitsDonated`, `donationDate` (indexed), `status` (`scheduled` | `completed` | `deferred`), `notes`, `verifiedByHospital` (Boolean), timestamps.
7. **`Notification`** (`notifications`)
   - `recipient` (ref `User`, indexed), `type` (`new_request` | `request_accepted` | `request_declined` | `request_fulfilled` | `request_cancelled` | `system`), `title`, `message`, `relatedRequest` (ref `BloodRequest`), `channels` (`{ inApp, emailSent, smsReady, pushReady }`), `isRead` (indexed), `readAt`, timestamps.
8. **`AdminLog`** (`adminlogs`)
   - `actor` (ref `User`, indexed), `action`, `targetType` (`user` | `donor` | `hospital` | `request` | `system`), `targetId`, `details`, `ipAddress`, timestamps.
9. **`SupportTicket`** (`supporttickets`)
   - `user` (optional ref `User`), `name`, `email`, `category`, `subject`, `message`, `status` (`open` | `resolved`), timestamps.

---

## 3. API Endpoints

- `GET /api/health` — Service & DB readiness check
- **Auth (`/api/auth`)**: `POST /register`, `POST /login`, `GET /me`, `PUT /password`
- **Donors (`/api/donors`)**: `GET /search` (smart matching with compatibility + geospatial distance + eligibility), `GET /me/profile`, `PUT /me/profile`, `PATCH /me/availability`, `GET /me/dashboard`, `POST /report/:donorId`
- **Patients (`/api/patients`)**: `GET /me/profile`, `PUT /me/profile`, `GET /me/dashboard`
- **Hospitals (`/api/hospitals`)**: `GET /` (verified directory), `GET /me/profile`, `PUT /me/profile`, `GET /me/dashboard`
- **Blood Requests (`/api/requests`)**: `POST /`, `GET /` (filterable emergency feed), `GET /mine`, `GET /nearby` (for donor), `GET /:id` (privacy-aware), `PATCH /:id/status`, `POST /:id/respond` (donor accept/decline + consent), `POST /:id/complete` (record fulfillment & donation)
- **Donations (`/api/donations`)**: `GET /me`, `POST /me` (log external/historical donation)
- **Notifications (`/api/notifications`)**: `GET /`, `PATCH /:id/read`, `PATCH /read-all`
- **Admin (`/api/admin`)**: `GET /analytics`, `GET /users`, `PATCH /users/:id`, `PATCH /donors/:id/verify`, `GET /hospitals`, `PATCH /hospitals/:id/verify`, `GET /requests`, `PATCH /requests/:id`, `GET /logs`
- **Support (`/api/support`)**: `POST /`, `GET /my`

---

## 4. Frontend Routes (All 21 Required Pages)

1. `/` — Landing Page
2. `/about` — About BloodConnect
3. `/how-it-works` — How It Works
4. `/register/donor` — Donor Registration
5. `/register` — User Registration (Patient / Hospital / Donor selector)
6. `/login` — Login
7. `/donor/dashboard` — Donor Dashboard
8. `/patient/dashboard` — Patient Dashboard
9. `/hospital/dashboard` — Hospital Dashboard
10. `/donors` — Find Blood Donors (Smart Matching + Interactive Leaflet Map)
11. `/requests/new` — Create Blood Request
12. `/requests` — Emergency Requests
13. `/requests/:id` — Request Details
14. `/notifications` — Notification Center
15. `/donations` — Donation History
16. `/profile` — User Profile
17. `/hospital/profile` — Hospital Profile
18. `/admin` — Admin Dashboard (Recharts Analytics)
19. `/admin/users` — User Management
20. `/admin/requests` — Request Management
21. `/support` — Contact and Support

---

## 5. External Integrations & Setup

- **MongoDB**: Standard `MONGODB_URI` in `server/.env`; local `USE_MEMORY_DB=true` mode available for instant dev/demo testing.
- **OpenStreetMap + Leaflet**: Tile layer `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` + built-in city geocoding lookup table + manual coordinate/address input so maps work offline/without paid API keys.
- **Nodemailer**: Optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` in `server/.env`. Falls back gracefully to structured notification logging when unconfigured.
- **Socket.IO**: Real-time in-app alerts for new emergency requests and donor responses.
