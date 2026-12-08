# BloodConnect — Emergency Blood Donor Network

**Tagline:** Every Drop Counts. Every Second Matters.  
**Repository:** `bloodconnect-emergency-blood-donor-network`  
**Student:** Saurabh Mukherjee (`BT240114CS`) — B.Tech 5th Semester Full-Stack Project with AI Integration

BloodConnect is a full-stack emergency healthcare coordination platform connecting voluntary blood donors, patients, verified hospitals, and platform administrators using medically reviewed blood-component compatibility rules, geospatial distance matching, real-time notifications, consent-based privacy protection, and an AI Blood Request Assistant.

---

## Functional Modules (8 Complete Modules)

1. **Authentication & User Management:** Registration, login, bcrypt hashing, JWT sessions, logout, forgot/reset password workflow, role-based access control, profile & password updates.
2. **Donor Management:** Donor onboarding, blood group/age/weight, city & GPS coordinates, availability toggle (`available` / `unavailable` / `cooldown`), last donation date, donation history.
3. **Emergency Blood Requests:** Create requests with patient info, blood component (`rbc`, `whole_blood`, `plasma`, `platelets`), units, urgency, hospital location, status lifecycle, cancellation/deletion.
4. **Smart Donor Matching:** Component-aware compatibility rules (distinguishing RBC vs. Plasma vs. Whole Blood), 56-day baseline interval readiness, availability filter, Haversine distance ranking, and Leaflet/OpenStreetMap visualization.
5. **Notification System:** In-app notification center, Socket.IO real-time updates, unread tracking, optional Nodemailer SMTP delivery, SMS/Push readiness metadata.
6. **Hospital Management:** Hospital registration with license number, admin verification workflow, institutional profile, request monitoring, and donor response tracking.
7. **Admin Dashboard:** Recharts analytics (blood group distribution & 6-month donation/request trends), user/donor verification, hospital verification, request moderation, suspicious account suspension, and audit logs.
8. **AI-Powered Blood Request Assistant:** Request completeness analyzer, workflow guidance, and urgency classification for human review—using Gemini/OpenAI when API credentials are configured, with a full deterministic rule-based fallback for local demonstrations.

---

## Documentation Links

- [Architecture & Routes](docs/ARCHITECTURE.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Production Deployment Guide (Atlas + Render + Vercel)](docs/DEPLOYMENT.md)
- [Test Plan & Executed Cases (TC00–TC15)](docs/TEST_PLAN.md)
- [AI Usage Log](docs/AI_USAGE_LOG.md)

---

## Localhost Setup & Running

### 1. Environment Variables
Copy `server/.env.example` to `server/.env` and configure:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/bloodconnect
JWT_SECRET=replace_with_strong_32_char_random_secret
# Optional AI Keys (rule-based fallback works automatically when blank)
GEMINI_API_KEY=
OPENAI_API_KEY=
```

### 2. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Run Locally (`http://localhost:5173` & `http://localhost:5000`)
With a running MongoDB instance:
```bash
npm run seed   # optional demo dataset
npm run dev
```
Or without installing MongoDB locally (embedded MongoDB + demo dataset):
```bash
npm run dev:demo
```

### 4. Run Tests & Production Build
```bash
npm --prefix server test
npm run build
```

---

## Clinical & Privacy Safeguards

- **Privacy-by-Default:** Donor phone numbers, emails, and street addresses are hidden from public searches and revealed only upon explicit donor consent when accepting a request.
- **Medical Disclaimer:** BloodConnect and its AI Assistant are coordination tools only. They do not diagnose patients, certify medical eligibility, or replace certified blood bank screening, TTI testing, or crossmatching.
