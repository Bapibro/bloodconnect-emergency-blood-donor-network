# BloodConnect — Database Design & ER Diagram (Supabase PostgreSQL)

**Database Engine:** PostgreSQL (Supabase Cloud)  
**Migration File:** [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql)

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  USERS ||--o| DONOR_PROFILES : "1:1 (cascade delete)"
  USERS ||--o| PATIENT_PROFILES : "1:1 (cascade delete)"
  USERS ||--o| HOSPITALS : "1:1 (cascade delete)"
  USERS ||--o{ HOSPITALS : "verifies (verified_by)"
  USERS ||--o{ BLOOD_REQUESTS : "creates (requester_id)"
  HOSPITALS ||--o{ BLOOD_REQUESTS : "optional link (hospital_id)"
  BLOOD_REQUESTS ||--o{ REQUEST_RESPONSES : "receives"
  USERS ||--o{ REQUEST_RESPONSES : "responds (donor_id)"
  DONOR_PROFILES ||--o{ REQUEST_RESPONSES : "profile ref"
  USERS ||--o{ DONATION_RECORDS : "donates"
  DONOR_PROFILES ||--o{ DONATION_RECORDS : "tracks"
  BLOOD_REQUESTS ||--o{ DONATION_RECORDS : "optional fulfillment"
  USERS ||--o{ NOTIFICATIONS : "receives (recipient_id)"
  BLOOD_REQUESTS ||--o{ NOTIFICATIONS : "related request"
  USERS ||--o{ ADMIN_LOGS : "performs (actor_id)"
  USERS ||--o{ SUPPORT_TICKETS : "optional submitter"

  USERS {
    uuid id PK
    varchar name
    varchar email UK
    text password_hash
    varchar phone
    varchar role
    boolean is_active
    boolean is_suspended
    int reported_count
    jsonb report_notes
    timestamptz created_at
  }

  DONOR_PROFILES {
    uuid id PK
    uuid user_id FK
    int age
    numeric weight_kg
    varchar blood_group
    varchar availability_status
    varchar verification_status
    date last_donation_date
    int total_donations
    varchar city
    double lat
    double lng
  }

  PATIENT_PROFILES {
    uuid id PK
    uuid user_id FK
    varchar blood_group
    varchar emergency_contact_name
    varchar emergency_contact_phone
    varchar city
  }

  HOSPITALS {
    uuid id PK
    uuid user_id FK
    varchar hospital_name
    varchar registration_number UK
    varchar hospital_type
    varchar verification_status
    uuid verified_by FK
    varchar emergency_desk_phone
    boolean has_blood_bank
    varchar city
  }

  BLOOD_REQUESTS {
    uuid id PK
    uuid requester_id FK
    uuid hospital_id FK
    varchar patient_name
    varchar blood_group
    varchar component_type
    int units_required
    int units_fulfilled
    varchar urgency_level
    varchar status
    timestamptz required_by_date
    varchar city
  }

  REQUEST_RESPONSES {
    uuid id PK
    uuid request_id FK
    uuid donor_id FK
    uuid donor_profile_id FK
    varchar status
    text message
    boolean consent_to_share_contact
    timestamptz responded_at
  }

  DONATION_RECORDS {
    uuid id PK
    uuid donor_id FK
    uuid donor_profile_id FK
    uuid blood_request_id FK
    varchar blood_group
    varchar component_type
    int units_donated
    date donation_date
    varchar status
  }

  NOTIFICATIONS {
    uuid id PK
    uuid recipient_id FK
    uuid related_request_id FK
    varchar type
    varchar title
    text message
    boolean is_read
    timestamptz read_at
  }

  ADMIN_LOGS {
    uuid id PK
    uuid actor_id FK
    varchar action
    varchar target_type
    varchar target_id
    text details
    timestamptz created_at
  }

  SUPPORT_TICKETS {
    uuid id PK
    uuid user_id FK
    varchar name
    varchar email
    varchar category
    varchar subject
    varchar status
    timestamptz created_at
  }
```

---

## 2. Tables, Constraints & Indexes

1. **`public.users`**
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `name`, `email UNIQUE`, `password_hash`, `phone`, `role CHECK ('donor' | 'patient' | 'hospital' | 'admin')`, `is_active`, `is_suspended`, `reported_count`, `report_notes JSONB`, `last_login_at`, `password_reset_token_hash`, `password_reset_expires_at`, `created_at`, `updated_at`.
   - Indexes: `idx_users_role_status`, `idx_users_email_lower`.

2. **`public.donor_profiles`**
   - `1:1` FK `user_id UUID UNIQUE REFERENCES public.users(id) ON DELETE CASCADE`.
   - Check constraints: `age BETWEEN 18 AND 65`, `weight_kg BETWEEN 40 AND 250`, `blood_group IN (...)`, `availability_status`, `verification_status`.
   - Search & coordinate indexes: `idx_donor_profiles_match (blood_group, availability_status, city)`, `idx_donor_profiles_coords (lat, lng)`.

3. **`public.patient_profiles`**
   - `1:1` FK `user_id UUID UNIQUE REFERENCES public.users(id) ON DELETE CASCADE`.

4. **`public.hospitals`**
   - `1:1` FK `user_id UUID UNIQUE REFERENCES public.users(id) ON DELETE CASCADE`, `registration_number UNIQUE`, `verified_by REFERENCES public.users(id) ON DELETE SET NULL`.
   - Indexes: `idx_hospitals_status_city`, `idx_hospitals_name`.

5. **`public.blood_requests`**
   - FKs: `requester_id REFERENCES public.users(id) ON DELETE CASCADE`, `hospital_id REFERENCES public.hospitals(id) ON DELETE SET NULL`.
   - Check constraints on `blood_group`, `component_type`, `units_required BETWEEN 1 AND 20`, `urgency_level`, `status`.
   - Indexes: `idx_blood_requests_feed`, `idx_blood_requests_requester`, `idx_blood_requests_required_date`.

6. **`public.request_responses`**
   - Normalized join table: `request_id REFERENCES public.blood_requests(id) ON DELETE CASCADE`, `donor_id REFERENCES public.users(id) ON DELETE CASCADE`, `donor_profile_id REFERENCES public.donor_profiles(id) ON DELETE CASCADE`, `consent_to_share_contact BOOLEAN DEFAULT FALSE`, `UNIQUE (request_id, donor_id)`.

7. **`public.donation_records`**
   - FKs: `donor_id`, `donor_profile_id`, `blood_request_id ON DELETE SET NULL`.
   - Index: `idx_donation_records_donor_date (donor_id, donation_date DESC)`.

8. **`public.notifications`**
   - FKs: `recipient_id REFERENCES public.users(id) ON DELETE CASCADE`, `related_request_id ON DELETE SET NULL`.
   - Index: `idx_notifications_recipient (recipient_id, is_read, created_at DESC)`.

9. **`public.admin_logs`**
   - Audit trail for user moderation, donor/hospital verification, request status moderation, and support ticket resolution (`target_type CHECK ('user' | 'donor' | 'hospital' | 'request' | 'system')`).

10. **`public.support_tickets`**
    - Public/authenticated contact & safety desk tickets (`category`, `status CHECK ('open' | 'resolved')`), manageable by administrators via `GET /api/support` and `PATCH /api/support/:id`.

---

## 3. Row Level Security (RLS)
- RLS is **enabled on all 10 tables** with `9` `updated_at` triggers and `33` indexes total.
- Direct `anon` / client PostgREST access is locked down by default (only public `SELECT` on verified hospitals and `INSERT` on support tickets).
- All backend API queries execute server-side on Render using `SUPABASE_SERVICE_ROLE_KEY`, which is never exposed to client code.
