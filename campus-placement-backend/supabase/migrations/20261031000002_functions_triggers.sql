-- ==============================================================
-- Migration: 002 — Functions & Triggers
-- Campus Placement Management System
-- ==============================================================

-- ─────────────────────────────────────────────
-- Helper: get_my_role()
--   Returns the role enum of the currently authenticated user.
--   Used heavily in RLS policies to avoid repeated subqueries.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
$$;

-- ─────────────────────────────────────────────
-- Helper: is_admin_or_faculty()
--   Convenience boolean for policy checks.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_admin_or_faculty()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('tnp_admin', 'faculty')
  )
$$;

-- ─────────────────────────────────────────────
-- Trigger Function 1: handle_new_user()
--   Fires AFTER INSERT ON auth.users.
--   Creates a matching row in public.profiles automatically.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role      public.user_role;
  v_full_name TEXT;
  v_dept      TEXT;
BEGIN
  -- Read optional metadata passed during sign-up
  -- e.g. supabase.auth.signUp({ options: { data: { role: 'student', full_name: 'John' } } })
  v_role      := COALESCE(
                   (NEW.raw_user_meta_data->>'role')::public.user_role,
                   'student'
                 );
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');
  v_dept      := NEW.raw_user_meta_data->>'department';

  INSERT INTO public.profiles (id, full_name, email, role, department)
  VALUES (
    NEW.id,
    v_full_name,
    NEW.email,
    v_role,
    v_dept
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Attach trigger to auth.users (run once; idempotent guard)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─────────────────────────────────────────────
-- Auto-update updated_at timestamps
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'student_details', 'companies',
    'drives', 'applications', 'drive_rounds', 'notices'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I;
       CREATE TRIGGER trg_set_updated_at
         BEFORE UPDATE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END;
$$;

-- ─────────────────────────────────────────────
-- Function 2: check_student_eligibility()
--   Returns (eligible BOOLEAN, reason TEXT).
--   Validates all placement criteria before application.
-- ─────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.eligibility_result AS (
    eligible BOOLEAN,
    reason   TEXT
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.check_student_eligibility(
  p_student_id UUID,
  p_drive_id   UUID
)
RETURNS public.eligibility_result
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student  public.student_details%ROWTYPE;
  v_profile  public.profiles%ROWTYPE;
  v_drive    public.drives%ROWTYPE;
  v_result   public.eligibility_result;
BEGIN
  -- ── Load student data ──────────────────────────────
  SELECT * INTO v_student
  FROM public.student_details
  WHERE student_id = p_student_id;

  IF NOT FOUND THEN
    v_result.eligible := FALSE;
    v_result.reason   := 'Student details not found. Please complete your academic profile.';
    RETURN v_result;
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = p_student_id AND role = 'student';

  IF NOT FOUND THEN
    v_result.eligible := FALSE;
    v_result.reason   := 'Profile not found or user is not a student.';
    RETURN v_result;
  END IF;

  -- ── Load drive data ────────────────────────────────
  SELECT * INTO v_drive
  FROM public.drives
  WHERE id = p_drive_id;

  IF NOT FOUND THEN
    v_result.eligible := FALSE;
    v_result.reason   := 'Drive not found.';
    RETURN v_result;
  END IF;

  -- ── Check 1: Profile must be verified ─────────────
  IF NOT v_student.is_verified THEN
    v_result.eligible := FALSE;
    v_result.reason   := 'Your academic profile has not been verified by faculty yet.';
    RETURN v_result;
  END IF;

  -- ── Check 2: Drive must be open for applications ───
  IF v_drive.status NOT IN ('upcoming', 'ongoing') THEN
    v_result.eligible := FALSE;
    v_result.reason   := format(
      'Drive is not accepting applications (current status: %s).',
      v_drive.status
    );
    RETURN v_result;
  END IF;

  -- ── Check 3: Application deadline must not have passed
  IF NOW() > v_drive.deadline THEN
    v_result.eligible := FALSE;
    v_result.reason   := format(
      'Application deadline has passed (deadline: %s).',
      v_drive.deadline AT TIME ZONE 'IST'
    );
    RETURN v_result;
  END IF;

  -- ── Check 4: CGPA requirement ──────────────────────
  IF v_student.cgpa < v_drive.min_cgpa THEN
    v_result.eligible := FALSE;
    v_result.reason   := format(
      'CGPA %.2f is below the required minimum of %.2f.',
      v_student.cgpa, v_drive.min_cgpa
    );
    RETURN v_result;
  END IF;

  -- ── Check 5: Active backlogs ───────────────────────
  IF v_student.active_backlogs > v_drive.max_backlogs THEN
    v_result.eligible := FALSE;
    v_result.reason   := format(
      'You have %s active backlog(s); maximum allowed is %s.',
      v_student.active_backlogs, v_drive.max_backlogs
    );
    RETURN v_result;
  END IF;

  -- ── Check 6: Department filter ─────────────────────
  IF v_profile.department IS NULL
     OR NOT (v_profile.department = ANY(v_drive.allowed_departments)) THEN
    v_result.eligible := FALSE;
    v_result.reason   := format(
      'Your department (%s) is not eligible. Allowed: %s.',
      COALESCE(v_profile.department, 'Not set'),
      array_to_string(v_drive.allowed_departments, ', ')
    );
    RETURN v_result;
  END IF;

  -- ── All checks passed ──────────────────────────────
  v_result.eligible := TRUE;
  v_result.reason   := 'Eligible to apply.';
  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.check_student_eligibility IS
  'Returns (eligible, reason) for a student-drive pair. Used by trigger and client-side pre-validation.';

-- ─────────────────────────────────────────────
-- Trigger Function 3: guard_application_insert()
--   BEFORE INSERT on applications.
--   Blocks ineligible or unverified students.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.guard_application_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_check public.eligibility_result;
BEGIN
  -- Only enforce for student role; admins can manually insert
  IF public.get_my_role() = 'tnp_admin' THEN
    RETURN NEW;
  END IF;

  -- Students can only insert for themselves
  IF NEW.student_id <> auth.uid() THEN
    RAISE EXCEPTION 'You cannot apply on behalf of another student.';
  END IF;

  v_check := public.check_student_eligibility(NEW.student_id, NEW.drive_id);

  IF NOT v_check.eligible THEN
    RAISE EXCEPTION 'Application blocked: %', v_check.reason;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_application_insert ON public.applications;
CREATE TRIGGER trg_guard_application_insert
  BEFORE INSERT ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_application_insert();

-- ─────────────────────────────────────────────
-- Function 4: get_drive_stats(p_drive_id UUID)
--   Utility for dashboard — returns application counts per status.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_drive_stats(p_drive_id UUID)
RETURNS TABLE (
  status           TEXT,
  count            BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT status::TEXT, COUNT(*) AS count
  FROM public.applications
  WHERE drive_id = p_drive_id
  GROUP BY status
  ORDER BY status;
$$;

-- ─────────────────────────────────────────────
-- Function 5: get_student_applications_summary(p_student_id UUID)
--   For student dashboard — their application history.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_student_applications_summary(p_student_id UUID)
RETURNS TABLE (
  application_id  UUID,
  drive_id        UUID,
  job_title       TEXT,
  company_name    TEXT,
  ctc_lpa         NUMERIC,
  drive_status    TEXT,
  app_status      TEXT,
  applied_at      TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    a.id,
    d.id,
    d.job_title,
    c.name,
    d.ctc_lpa,
    d.status::TEXT,
    a.status::TEXT,
    a.applied_at
  FROM public.applications a
  JOIN public.drives d   ON d.id = a.drive_id
  JOIN public.companies c ON c.id = d.company_id
  WHERE a.student_id = p_student_id
  ORDER BY a.applied_at DESC;
$$;
