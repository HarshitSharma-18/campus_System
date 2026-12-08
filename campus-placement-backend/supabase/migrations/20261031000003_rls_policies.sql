-- ==============================================================
-- Migration: 003 — Row-Level Security Policies
-- Campus Placement Management System
-- ==============================================================
-- Policy naming convention:
--   <table>_<action>_<who>
-- ─────────────────────────────────────────────────────────────

-- ══════════════════════════════════════════════
-- TABLE: profiles
-- ══════════════════════════════════════════════
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Any authenticated user can read their own profile
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- Faculty and admins can read ALL profiles
CREATE POLICY profiles_select_staff ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_admin_or_faculty());

-- Users can update only their own profile
-- (role field changes are blocked separately in student_details)
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    -- Prevent self-escalation: students cannot change their own role
    AND (
      role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
      OR public.get_my_role() = 'tnp_admin'
    )
  );

-- Only tnp_admin can INSERT profiles manually (e.g., bulk import)
-- Normal path is via handle_new_user() trigger (SECURITY DEFINER)
CREATE POLICY profiles_insert_admin ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'tnp_admin');

-- Only tnp_admin can delete profiles
CREATE POLICY profiles_delete_admin ON public.profiles
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');


-- ══════════════════════════════════════════════
-- TABLE: student_details
-- ══════════════════════════════════════════════
ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;

-- Students can view only their own academic record
CREATE POLICY student_details_select_own ON public.student_details
  FOR SELECT TO authenticated
  USING (student_id = auth.uid());

-- Faculty & admins can view all student_details
CREATE POLICY student_details_select_staff ON public.student_details
  FOR SELECT TO authenticated
  USING (public.is_admin_or_faculty());

-- Students can INSERT their own record (when profile is not yet verified)
CREATE POLICY student_details_insert_own ON public.student_details
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND public.get_my_role() = 'student'
  );

-- Students can UPDATE their OWN record ONLY while is_verified = FALSE
--   They must NOT be able to flip is_verified, verified_by, verified_at
CREATE POLICY student_details_update_own ON public.student_details
  FOR UPDATE TO authenticated
  USING (
    student_id = auth.uid()
    AND public.get_my_role() = 'student'
    AND is_verified = FALSE          -- locked once verified
  )
  WITH CHECK (
    student_id = auth.uid()
    -- Ensure student cannot self-verify
    AND is_verified = FALSE
    AND verified_by IS NULL
    AND verified_at IS NULL
  );

-- Faculty & tnp_admin can update all fields including is_verified
CREATE POLICY student_details_update_staff ON public.student_details
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_faculty());

-- Only tnp_admin can delete student_details rows
CREATE POLICY student_details_delete_admin ON public.student_details
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');


-- ══════════════════════════════════════════════
-- TABLE: companies
-- ══════════════════════════════════════════════
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read companies
CREATE POLICY companies_select_all ON public.companies
  FOR SELECT TO authenticated
  USING (TRUE);

-- Only tnp_admin can create/edit/delete companies
CREATE POLICY companies_insert_admin ON public.companies
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'tnp_admin');

CREATE POLICY companies_update_admin ON public.companies
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');

CREATE POLICY companies_delete_admin ON public.companies
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');


-- ══════════════════════════════════════════════
-- TABLE: drives
-- ══════════════════════════════════════════════
ALTER TABLE public.drives ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view drives
CREATE POLICY drives_select_all ON public.drives
  FOR SELECT TO authenticated
  USING (TRUE);

-- Only tnp_admin can create/edit/delete drives
CREATE POLICY drives_insert_admin ON public.drives
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'tnp_admin');

CREATE POLICY drives_update_admin ON public.drives
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');

CREATE POLICY drives_delete_admin ON public.drives
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');


-- ══════════════════════════════════════════════
-- TABLE: drive_rounds
-- ══════════════════════════════════════════════
ALTER TABLE public.drive_rounds ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view rounds (for scheduling awareness)
CREATE POLICY drive_rounds_select_all ON public.drive_rounds
  FOR SELECT TO authenticated
  USING (TRUE);

-- Only tnp_admin can manage rounds
CREATE POLICY drive_rounds_insert_admin ON public.drive_rounds
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'tnp_admin');

CREATE POLICY drive_rounds_update_admin ON public.drive_rounds
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');

CREATE POLICY drive_rounds_delete_admin ON public.drive_rounds
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');


-- ══════════════════════════════════════════════
-- TABLE: applications
-- ══════════════════════════════════════════════
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- Students see ONLY their own applications
CREATE POLICY applications_select_own ON public.applications
  FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    AND public.get_my_role() = 'student'
  );

-- Faculty & admins can view ALL applications
CREATE POLICY applications_select_staff ON public.applications
  FOR SELECT TO authenticated
  USING (public.is_admin_or_faculty());

-- Students can INSERT their own application
-- (Eligibility is enforced by the BEFORE INSERT trigger)
CREATE POLICY applications_insert_student ON public.applications
  FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND public.get_my_role() = 'student'
  );

-- tnp_admin can also INSERT (e.g., importing offline applications)
CREATE POLICY applications_insert_admin ON public.applications
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'tnp_admin');

-- Only tnp_admin can UPDATE application status
CREATE POLICY applications_update_admin ON public.applications
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');

-- tnp_admin can delete applications
CREATE POLICY applications_delete_admin ON public.applications
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');


-- ══════════════════════════════════════════════
-- TABLE: notices
-- ══════════════════════════════════════════════
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read notices targeted at 'all' or their own role
CREATE POLICY notices_select_own_role ON public.notices
  FOR SELECT TO authenticated
  USING (
    target_role = 'all'
    OR target_role = (public.get_my_role())::TEXT
    OR public.is_admin_or_faculty()
  );

-- Faculty & tnp_admin can post notices
CREATE POLICY notices_insert_staff ON public.notices
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_or_faculty()
    AND posted_by = auth.uid()
  );

-- Only the original poster or tnp_admin can update
CREATE POLICY notices_update_own ON public.notices
  FOR UPDATE TO authenticated
  USING (
    posted_by = auth.uid()
    OR public.get_my_role() = 'tnp_admin'
  );

-- Only tnp_admin can hard-delete notices
CREATE POLICY notices_delete_admin ON public.notices
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'tnp_admin');
