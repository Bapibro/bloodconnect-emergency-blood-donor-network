# BloodConnect — Database Design Documentation (Supabase PostgreSQL)

**Database Engine:** PostgreSQL (Supabase Cloud)  
**Migration File:** [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql)

## Tables, Constraints & Relationships

1. **`public.users`**
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `name`, `email UNIQUE`, `password_hash`, `phone`, `role CHECK ('donor' | 'patient' | 'hospital' | 'admin')`, `is_active`, `is_suspended`, `reported_count`, `report_notes JSONB`, `last_login_at`, `password_reset_token_hash`, `password_reset_expires_at`, `created_at`, `updated_at`.
   - Indexes: `idx_users_role_status`, `idx_users_email_lower`.

2. **`public.donor_profiles`**
   - `1:1` FK `user_id UUID UNIQUE REFERENCES public.users(id) ON DELETE CASCADE`.
   - Check constraints: `age BETWEEN 18 AND 65`, `weight_kg BETWEEN 40 AND 250`, `blood_group IN (...)`, `availability_status`, `verification_status`.
   - Geospatial & search indexes: `idx_donor_profiles_match (blood_group, availability_status, city)`, `idx_donor_profiles_coords (lat, lng)`.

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
   - Normalized join table replacing embedded subdocuments: `request_id REFERENCES public.blood_requests(id) ON DELETE CASCADE`, `donor_id REFERENCES public.users(id) ON DELETE CASCADE`, `donor_profile_id REFERENCES public.donor_profiles(id) ON DELETE CASCADE`, `consent_to_share_contact BOOLEAN DEFAULT FALSE`, `UNIQUE (request_id, donor_id)`.

7. **`public.donation_records`**
   - FKs: `donor_id`, `donor_profile_id`, `blood_request_id ON DELETE SET NULL`.
   - Index: `idx_donation_records_donor_date (donor_id, donation_date DESC)`.

8. **`public.notifications`**
   - FKs: `recipient_id REFERENCES public.users(id) ON DELETE CASCADE`, `related_request_id ON DELETE SET NULL`.
   - Index: `idx_notifications_recipient (recipient_id, is_read, created_at DESC)`.

9. **`public.admin_logs`** & **`public.support_tickets`**
   - Audit logs and support desk submissions with `updated_at` triggers.

## Row Level Security (RLS)
- RLS is **enabled on all 10 tables**.
- Direct `anon` / client PostgREST access is locked down by default (only public `SELECT` on verified hospitals and `INSERT` on support tickets).
- All backend API operations run server-side using `SUPABASE_SERVICE_ROLE_KEY`, which is never exposed to frontend code.
