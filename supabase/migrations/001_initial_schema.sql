-- ============================================================================
-- BloodConnect — Supabase PostgreSQL Initial Schema Migration
-- Migrated from Mongoose models to normalized PostgreSQL tables with
-- constraints, foreign keys, indexes, triggers, and Row Level Security (RLS).
-- ============================================================================

-- Uses PostgreSQL built-in gen_random_uuid() (available in PG 13+ / Supabase)

-- Automatic updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. USERS
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL CHECK (char_length(trim(name)) >= 2),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone VARCHAR(30) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('donor', 'patient', 'hospital', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  reported_count INTEGER NOT NULL DEFAULT 0 CHECK (reported_count >= 0),
  report_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_login_at TIMESTAMPTZ NULL,
  password_reset_token_hash TEXT NULL,
  password_reset_expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role_status ON public.users (role, is_active, is_suspended);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON public.users (lower(email));

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. DONOR PROFILES
CREATE TABLE IF NOT EXISTS public.donor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  age INTEGER NOT NULL CHECK (age BETWEEN 18 AND 65),
  weight_kg INTEGER NOT NULL DEFAULT 60 CHECK (weight_kg BETWEEN 40 AND 250),
  blood_group VARCHAR(4) NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  availability_status VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'unavailable', 'cooldown')),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'flagged')),
  last_donation_date TIMESTAMPTZ NULL,
  total_donations INTEGER NOT NULL DEFAULT 0 CHECK (total_donations >= 0),
  medical_notes VARCHAR(500) NOT NULL DEFAULT '',
  allow_phone BOOLEAN NOT NULL DEFAULT TRUE,
  allow_email BOOLEAN NOT NULL DEFAULT TRUE,
  allow_in_app BOOLEAN NOT NULL DEFAULT TRUE,
  address VARCHAR(250) NOT NULL DEFAULT '',
  area VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL,
  state VARCHAR(80) NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donor_profiles_match ON public.donor_profiles (blood_group, availability_status, city);
CREATE INDEX IF NOT EXISTS idx_donor_profiles_verification ON public.donor_profiles (verification_status);
CREATE INDEX IF NOT EXISTS idx_donor_profiles_coords ON public.donor_profiles (lat, lng);

CREATE TRIGGER trg_donor_profiles_updated_at
  BEFORE UPDATE ON public.donor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. PATIENT PROFILES
CREATE TABLE IF NOT EXISTS public.patient_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  blood_group VARCHAR(4) NOT NULL DEFAULT '' CHECK (blood_group IN ('', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  emergency_contact_name VARCHAR(100) NOT NULL DEFAULT '',
  emergency_contact_phone VARCHAR(30) NOT NULL DEFAULT '',
  address VARCHAR(250) NOT NULL DEFAULT '',
  area VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL DEFAULT '',
  state VARCHAR(80) NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NULL,
  lng DOUBLE PRECISION NULL,
  medical_condition_notes VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patient_profiles_city ON public.patient_profiles (city);

CREATE TRIGGER trg_patient_profiles_updated_at
  BEFORE UPDATE ON public.patient_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. HOSPITALS
CREATE TABLE IF NOT EXISTS public.hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  hospital_name VARCHAR(160) NOT NULL,
  registration_number VARCHAR(80) NOT NULL UNIQUE,
  hospital_type VARCHAR(20) NOT NULL DEFAULT 'private' CHECK (hospital_type IN ('government', 'private', 'blood_bank', 'clinic')),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verified_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ NULL,
  verification_notes VARCHAR(300) NOT NULL DEFAULT '',
  contact_email VARCHAR(255) NOT NULL DEFAULT '',
  contact_phone VARCHAR(30) NOT NULL,
  emergency_desk_phone VARCHAR(30) NOT NULL DEFAULT '',
  has_blood_bank BOOLEAN NOT NULL DEFAULT TRUE,
  address VARCHAR(250) NOT NULL,
  area VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL,
  state VARCHAR(80) NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hospitals_status_city ON public.hospitals (verification_status, city);
CREATE INDEX IF NOT EXISTS idx_hospitals_name ON public.hospitals (hospital_name);

CREATE TRIGGER trg_hospitals_updated_at
  BEFORE UPDATE ON public.hospitals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. BLOOD REQUESTS
CREATE TABLE IF NOT EXISTS public.blood_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  requester_role VARCHAR(20) NOT NULL CHECK (requester_role IN ('patient', 'hospital', 'admin')),
  hospital_id UUID NULL REFERENCES public.hospitals(id) ON DELETE SET NULL,
  patient_name VARCHAR(120) NOT NULL,
  blood_group VARCHAR(4) NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component_type VARCHAR(20) NOT NULL DEFAULT 'rbc' CHECK (component_type IN ('rbc', 'whole_blood', 'plasma', 'platelets')),
  units_required INTEGER NOT NULL CHECK (units_required BETWEEN 1 AND 20),
  units_fulfilled INTEGER NOT NULL DEFAULT 0 CHECK (units_fulfilled >= 0),
  hospital_name VARCHAR(160) NOT NULL,
  hospital_address VARCHAR(260) NOT NULL,
  city VARCHAR(80) NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  required_by_date TIMESTAMPTZ NOT NULL,
  urgency_level VARCHAR(20) NOT NULL DEFAULT 'urgent' CHECK (urgency_level IN ('critical', 'urgent', 'standard')),
  contact_name VARCHAR(100) NOT NULL,
  contact_phone VARCHAR(30) NOT NULL,
  additional_instructions VARCHAR(1000) NOT NULL DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Matching Donors', 'Donor Responded', 'Fulfilled', 'Cancelled', 'Expired')),
  notified_donor_count INTEGER NOT NULL DEFAULT 0 CHECK (notified_donor_count >= 0),
  fulfilled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blood_requests_feed ON public.blood_requests (status, urgency_level, blood_group, city);
CREATE INDEX IF NOT EXISTS idx_blood_requests_requester ON public.blood_requests (requester_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blood_requests_required_date ON public.blood_requests (required_by_date);

CREATE TRIGGER trg_blood_requests_updated_at
  BEFORE UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. REQUEST RESPONSES (Normalized from embedded Mongoose subdocuments)
CREATE TABLE IF NOT EXISTS public.request_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.blood_requests(id) ON DELETE CASCADE,
  donor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  donor_profile_id UUID NOT NULL REFERENCES public.donor_profiles(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('accepted', 'declined', 'completed')),
  message VARCHAR(400) NOT NULL DEFAULT '',
  consent_to_share_contact BOOLEAN NOT NULL DEFAULT FALSE,
  responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, donor_id)
);

CREATE INDEX IF NOT EXISTS idx_request_responses_request ON public.request_responses (request_id);
CREATE INDEX IF NOT EXISTS idx_request_responses_donor ON public.request_responses (donor_id);

-- 7. DONATION RECORDS
CREATE TABLE IF NOT EXISTS public.donation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  donor_profile_id UUID NOT NULL REFERENCES public.donor_profiles(id) ON DELETE CASCADE,
  blood_request_id UUID NULL REFERENCES public.blood_requests(id) ON DELETE SET NULL,
  hospital_name VARCHAR(160) NOT NULL,
  city VARCHAR(80) NOT NULL,
  blood_group VARCHAR(4) NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component_type VARCHAR(20) NOT NULL DEFAULT 'rbc' CHECK (component_type IN ('rbc', 'whole_blood', 'plasma', 'platelets')),
  units_donated INTEGER NOT NULL DEFAULT 1 CHECK (units_donated BETWEEN 1 AND 5),
  donation_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('scheduled', 'completed', 'deferred')),
  verified_by_hospital BOOLEAN NOT NULL DEFAULT FALSE,
  notes VARCHAR(400) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donation_records_donor_date ON public.donation_records (donor_id, donation_date DESC);

CREATE TRIGGER trg_donation_records_updated_at
  BEFORE UPDATE ON public.donation_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type VARCHAR(30) NOT NULL CHECK (type IN ('new_request', 'request_accepted', 'request_declined', 'request_fulfilled', 'request_cancelled', 'system')),
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  related_request_id UUID NULL REFERENCES public.blood_requests(id) ON DELETE SET NULL,
  in_app BOOLEAN NOT NULL DEFAULT TRUE,
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  sms_ready BOOLEAN NOT NULL DEFAULT TRUE,
  push_ready BOOLEAN NOT NULL DEFAULT TRUE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications (recipient_id, is_read, created_at DESC);

CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. ADMIN LOGS
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('user', 'donor', 'hospital', 'request', 'system')),
  target_id VARCHAR(100) NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  ip_address VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON public.admin_logs (created_at DESC);

CREATE TRIGGER trg_admin_logs_updated_at
  BEFORE UPDATE ON public.admin_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'general' CHECK (category IN ('emergency_help', 'account_issue', 'hospital_verification', 'privacy_report', 'general')),
  subject VARCHAR(160) NOT NULL,
  message VARCHAR(2000) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_created ON public.support_tickets (created_at DESC);

CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Backend Express server uses SUPABASE_SERVICE_ROLE_KEY (server-side only),
-- while direct anon/authenticated PostgREST access is locked down by default.
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- Public read-only access ONLY to verified hospitals directory (non-sensitive institutional fields)
CREATE POLICY "Public can view verified hospitals"
  ON public.hospitals FOR SELECT
  USING (verification_status = 'verified');

-- Allow authenticated/anon support ticket submission directly if ever enabled
CREATE POLICY "Anyone can create support tickets"
  ON public.support_tickets FOR INSERT
  WITH CHECK (true);
