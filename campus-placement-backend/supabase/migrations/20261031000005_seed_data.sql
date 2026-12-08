-- ==============================================================
-- Migration: 005 — Seed Data (optional dev/staging seed)
-- Campus Placement Management System
-- WARNING: Do NOT run this on production.
-- ==============================================================

-- ─────────────────────────────────────────────
-- Seed companies
-- ─────────────────────────────────────────────
INSERT INTO public.companies (id, name, website, tier, description)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'Google',
    'https://careers.google.com',
    'Tier 1',
    'Global tech leader — search, cloud, and AI.'
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'Infosys',
    'https://www.infosys.com/careers',
    'Tier 2',
    'Leading IT services and consulting company.'
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'TechMahindra',
    'https://www.techmahindra.com',
    'Tier 2',
    'Digital transformation services company.'
  )
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────
-- Seed drives (referenced company must exist)
-- ─────────────────────────────────────────────
INSERT INTO public.drives (
  id, company_id, job_title, job_description,
  ctc_lpa, min_cgpa, max_backlogs, allowed_departments,
  drive_date, deadline, venue, status
)
VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111',
    'Software Engineer – New Grad',
    'Build and scale products used by billions.',
    28.00, 7.50, 0, ARRAY['CSE','ECE'],
    NOW() + INTERVAL '30 days',
    NOW() + INTERVAL '15 days',
    'Virtual – Google Meet',
    'upcoming'
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '22222222-2222-2222-2222-222222222222',
    'Systems Engineer',
    'Campus hire for IT services and client projects.',
    3.60, 6.00, 2, ARRAY['CSE','ECE','MECH','CIVIL','EEE'],
    NOW() + INTERVAL '20 days',
    NOW() + INTERVAL '10 days',
    'Audi 2, Main Campus',
    'upcoming'
  )
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────
-- Seed drive rounds for Google drive
-- ─────────────────────────────────────────────
INSERT INTO public.drive_rounds (drive_id, round_number, round_name, scheduled_at, venue)
VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1,
    'Online Coding Test',
    NOW() + INTERVAL '16 days',
    'Virtual – HackerRank'
  ),
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 2,
    'Technical Phone Screen',
    NOW() + INTERVAL '20 days',
    'Virtual – Google Meet'
  ),
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 3,
    'Full Onsite (4 rounds)',
    NOW() + INTERVAL '28 days',
    'Virtual – Google Meet'
  )
ON CONFLICT (drive_id, round_number) DO NOTHING;
