-- ==============================================================
-- Migration: 001 — Initial Schema
-- Campus Placement Management System
-- ==============================================================

-- ─────────────────────────────────────────────
-- 0. Extensions
-- ─────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- for fast text search on names

-- ─────────────────────────────────────────────
-- 1. Custom ENUM types
-- ─────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('student', 'faculty', 'tnp_admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.drive_status AS ENUM ('upcoming', 'ongoing', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.application_status AS ENUM (
    'applied', 'shortlisted', 'in_interview', 'rejected', 'offered'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ─────────────────────────────────────────────
-- 2. profiles
--    One row per auth.users entry.
--    Created automatically via trigger (migration 002).
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id            UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT        NOT NULL DEFAULT '',
  email         TEXT        NOT NULL,
  role          public.user_role NOT NULL DEFAULT 'student',
  department    TEXT,                         -- 'CSE','ECE','MECH', etc.
  phone         TEXT,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS
  'Public profile mirror of auth.users. Role determines access throughout the system.';

-- ─────────────────────────────────────────────
-- 3. student_details
--    Academic & eligibility data — one row per student profile.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.student_details (
  student_id          UUID        PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  roll_number         TEXT        UNIQUE NOT NULL,
  batch_year          SMALLINT    NOT NULL,                -- e.g. 2025
  cgpa                NUMERIC(4,2) NOT NULL DEFAULT 0.00
                        CHECK (cgpa >= 0 AND cgpa <= 10),
  tenth_percentage    NUMERIC(5,2) NOT NULL DEFAULT 0.00
                        CHECK (tenth_percentage >= 0 AND tenth_percentage <= 100),
  twelfth_percentage  NUMERIC(5,2) NOT NULL DEFAULT 0.00
                        CHECK (twelfth_percentage >= 0 AND twelfth_percentage <= 100),
  active_backlogs     INT         NOT NULL DEFAULT 0 CHECK (active_backlogs >= 0),
  cleared_backlogs    INT         NOT NULL DEFAULT 0 CHECK (cleared_backlogs >= 0),
  resume_url          TEXT,
  is_verified         BOOLEAN     NOT NULL DEFAULT FALSE,
  verified_by         UUID        REFERENCES public.profiles(id),
  verified_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN public.student_details.is_verified IS
  'Set to TRUE only by faculty or tnp_admin after credential verification.';

-- ─────────────────────────────────────────────
-- 4. companies
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.companies (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  website     TEXT,
  tier        TEXT        NOT NULL DEFAULT 'Tier 3',  -- 'Tier 1','Tier 2','Tier 3'
  logo_url    TEXT,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- 5. drives
--    Each placement drive belongs to a company.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.drives (
  id                  UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id          UUID              NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  job_title           TEXT              NOT NULL,
  job_description     TEXT,
  ctc_lpa             NUMERIC(6,2),     -- Cost To Company in Lakhs Per Annum
  stipend             TEXT,             -- free-form: '15,000/month' or 'Unpaid'
  -- Eligibility criteria
  min_cgpa            NUMERIC(4,2)      NOT NULL DEFAULT 0.00,
  max_backlogs        INT               NOT NULL DEFAULT 0,
  allowed_departments TEXT[]            NOT NULL DEFAULT ARRAY['CSE','ECE','MECH','CIVIL','EEE'],
  -- Logistics
  drive_date          TIMESTAMPTZ,
  deadline            TIMESTAMPTZ       NOT NULL,
  venue               TEXT,             -- 'Audi 2' or 'https://meet.google.com/xyz'
  status              public.drive_status NOT NULL DEFAULT 'upcoming',
  posted_by           UUID              REFERENCES public.profiles(id),
  created_at          TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  CONSTRAINT deadline_after_creation CHECK (deadline > created_at)
);

-- ─────────────────────────────────────────────
-- 6. applications
--    One record per (student x drive) pair.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.applications (
  id          UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
  drive_id    UUID                    NOT NULL REFERENCES public.drives(id) ON DELETE CASCADE,
  student_id  UUID                    NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status      public.application_status NOT NULL DEFAULT 'applied',
  applied_at  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
  notes       TEXT,                   -- internal notes by admin/faculty
  CONSTRAINT uq_drive_student UNIQUE (drive_id, student_id)
);

-- ─────────────────────────────────────────────
-- 7. drive_rounds
--    Ordered interview/test rounds within a drive.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.drive_rounds (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  drive_id      UUID        NOT NULL REFERENCES public.drives(id) ON DELETE CASCADE,
  round_number  INT         NOT NULL CHECK (round_number > 0),
  round_name    TEXT        NOT NULL,   -- 'Online Test', 'Technical Interview 1', 'HR'
  scheduled_at  TIMESTAMPTZ,
  venue         TEXT,
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_drive_round_number UNIQUE (drive_id, round_number)
);

-- ─────────────────────────────────────────────
-- 8. notices
--    Announcements broadcast by TNP/faculty.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notices (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT        NOT NULL,
  content         TEXT        NOT NULL,
  attachment_url  TEXT,
  posted_by       UUID        NOT NULL REFERENCES public.profiles(id),
  target_role     TEXT        NOT NULL DEFAULT 'all',   -- 'all','student','faculty','tnp_admin'
  is_pinned       BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- 9. Indexes for common query patterns
-- ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_profiles_role       ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_department ON public.profiles(department);

CREATE INDEX IF NOT EXISTS idx_drives_status       ON public.drives(status);
CREATE INDEX IF NOT EXISTS idx_drives_company      ON public.drives(company_id);
CREATE INDEX IF NOT EXISTS idx_drives_deadline     ON public.drives(deadline);

CREATE INDEX IF NOT EXISTS idx_applications_student ON public.applications(student_id);
CREATE INDEX IF NOT EXISTS idx_applications_drive   ON public.applications(drive_id);
CREATE INDEX IF NOT EXISTS idx_applications_status  ON public.applications(status);

CREATE INDEX IF NOT EXISTS idx_drive_rounds_drive  ON public.drive_rounds(drive_id);
CREATE INDEX IF NOT EXISTS idx_notices_target      ON public.notices(target_role);
CREATE INDEX IF NOT EXISTS idx_notices_posted_by   ON public.notices(posted_by);

-- GIN index for department array filtering
CREATE INDEX IF NOT EXISTS idx_drives_dept_gin ON public.drives USING GIN(allowed_departments);
