-- ============================================================================
-- JU Students Prosperity Party — Complete PostgreSQL & RLS Schema
-- Run this script in your Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'member_status') THEN
    CREATE TYPE public.member_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'content_status') THEN
    CREATE TYPE public.content_status AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'proposal_category') THEN
    CREATE TYPE public.proposal_category AS ENUM ('Policy', 'Event', 'Equipment', 'Initiative', 'Educational');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'proposal_workflow_status') THEN
    CREATE TYPE public.proposal_workflow_status AS ENUM ('DRAFT', 'APPROVED', 'PUBLISHED', 'ARCHIVED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'broadcast_channel') THEN
    CREATE TYPE public.broadcast_channel AS ENUM ('SMS', 'EMAIL', 'BOTH');
  END IF;
END
$$;

-- 2. Tables

-- 2a. Members (Sensitive PII — strictly protected by RLS)
CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  department text NOT NULL CHECK (char_length(trim(department)) >= 2),
  phone text NOT NULL UNIQUE CHECK (phone ~ '^\+251[79]\d{8}$'),
  email text NOT NULL UNIQUE CHECK (position('@' IN email) > 1),
  telegram_username text,
  status public.member_status NOT NULL DEFAULT 'PENDING',
  consent_given boolean NOT NULL DEFAULT false,
  consent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_members_status ON public.members (status);
CREATE INDEX IF NOT EXISTS idx_members_department ON public.members (department);
CREATE INDEX IF NOT EXISTS idx_members_created_at ON public.members (created_at DESC);

-- 2b. Announcements & News (Public can read PUBLISHED only)
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  category text NOT NULL DEFAULT 'General',
  description text NOT NULL CHECK (char_length(trim(description)) >= 10),
  image_url text,
  attachment_url text,
  attachment_filename text,
  external_reference text,
  status public.content_status NOT NULL DEFAULT 'DRAFT',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_status ON public.announcements (status);
CREATE INDEX IF NOT EXISTS idx_announcements_published_at ON public.announcements (published_at DESC);

-- 2c. Educational Resources (PDF Library — Public can read PUBLISHED only)
CREATE TABLE IF NOT EXISTS public.educational_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  category text NOT NULL DEFAULT 'Educational',
  description text NOT NULL CHECK (char_length(trim(description)) >= 10),
  pdf_url text NOT NULL,
  pdf_filename text NOT NULL,
  status public.content_status NOT NULL DEFAULT 'DRAFT',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_edu_resources_status ON public.educational_resources (status);
CREATE INDEX IF NOT EXISTS idx_edu_resources_published_at ON public.educational_resources (published_at DESC);

-- 2d. Proposals (Private by default unless explicitly APPROVED/PUBLISHED)
CREATE TABLE IF NOT EXISTS public.proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  category public.proposal_category NOT NULL DEFAULT 'Initiative',
  body text NOT NULL CHECK (char_length(trim(body)) >= 10),
  cta_label text NOT NULL DEFAULT 'Learn More',
  cta_url text,
  pdf_url text,
  pdf_filename text,
  status public.proposal_workflow_status NOT NULL DEFAULT 'DRAFT',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_proposals_status ON public.proposals (status);
CREATE INDEX IF NOT EXISTS idx_proposals_category ON public.proposals (category);

-- 2e. Admin Profiles
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT 'Chapter Administrator',
  role text NOT NULL DEFAULT 'ADMIN',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2f. Broadcast Preparation Logs
CREATE TABLE IF NOT EXISTS public.broadcast_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel public.broadcast_channel NOT NULL,
  target_audience text NOT NULL,
  recipient_count integer NOT NULL CHECK (recipient_count >= 0),
  batch_count integer NOT NULL DEFAULT 1 CHECK (batch_count >= 1),
  message_snippet text NOT NULL,
  prepared_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  dispatched_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_broadcast_logs_dispatched_at ON public.broadcast_logs (dispatched_at DESC);

-- 2g. Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- 3. Trusted database-backed administrator check
-- The owner bypasses admin_profiles RLS to prevent recursive policy checks.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles AS profile
    WHERE profile.id = (SELECT auth.uid())
      AND profile.role = 'ADMIN'
  );
$function$;

ALTER FUNCTION public.is_admin() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- 4. Enable Row Level Security (RLS) on all protected tables
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.educational_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcast_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 5. Minimize grants before applying row-level policies
REVOKE ALL ON TABLE public.members, public.announcements,
  public.educational_resources, public.proposals, public.admin_profiles,
  public.broadcast_logs, public.audit_logs
FROM PUBLIC, anon, authenticated;

GRANT INSERT ON TABLE public.members TO anon, authenticated;
GRANT SELECT ON TABLE public.announcements, public.educational_resources,
  public.proposals TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.members,
  public.announcements, public.educational_resources, public.proposals
TO authenticated;
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;
GRANT SELECT, INSERT ON TABLE public.broadcast_logs, public.audit_logs
TO authenticated;

-- 6. Membership requests: public insert only; only admins can read or moderate.
DROP POLICY IF EXISTS "Public can submit pending membership request" ON public.members;
DROP POLICY IF EXISTS "Admins full access to members" ON public.members;
DROP POLICY IF EXISTS "portal_members_admin" ON public.members;
DROP POLICY IF EXISTS "portal_members_public_insert" ON public.members;
DROP POLICY IF EXISTS "portal_members_select_boundary" ON public.members;
DROP POLICY IF EXISTS "portal_members_insert_boundary" ON public.members;
DROP POLICY IF EXISTS "portal_members_update_boundary" ON public.members;
DROP POLICY IF EXISTS "portal_members_delete_boundary" ON public.members;
CREATE POLICY "portal_members_admin"
  ON public.members FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_members_public_insert"
  ON public.members FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'PENDING' AND consent_given IS TRUE);
CREATE POLICY "portal_members_select_boundary"
  ON public.members AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (public.is_admin());
CREATE POLICY "portal_members_insert_boundary"
  ON public.members AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.is_admin()
    OR (status = 'PENDING' AND consent_given IS TRUE)
  );
CREATE POLICY "portal_members_update_boundary"
  ON public.members AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_members_delete_boundary"
  ON public.members AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (public.is_admin());

-- 7. Published content is readable publicly; mutations require an administrator.
DROP POLICY IF EXISTS "Public reads published announcements" ON public.announcements;
DROP POLICY IF EXISTS "Admins full access to announcements" ON public.announcements;
DROP POLICY IF EXISTS "portal_announcements_public_read" ON public.announcements;
DROP POLICY IF EXISTS "portal_announcements_admin" ON public.announcements;
DROP POLICY IF EXISTS "portal_announcements_read_boundary" ON public.announcements;
DROP POLICY IF EXISTS "portal_announcements_insert_boundary" ON public.announcements;
DROP POLICY IF EXISTS "portal_announcements_update_boundary" ON public.announcements;
DROP POLICY IF EXISTS "portal_announcements_delete_boundary" ON public.announcements;
CREATE POLICY "portal_announcements_public_read"
  ON public.announcements FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED');
CREATE POLICY "portal_announcements_admin"
  ON public.announcements FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_announcements_read_boundary"
  ON public.announcements AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED' OR public.is_admin());
CREATE POLICY "portal_announcements_insert_boundary"
  ON public.announcements AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (public.is_admin());
CREATE POLICY "portal_announcements_update_boundary"
  ON public.announcements AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_announcements_delete_boundary"
  ON public.announcements AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Public reads published educational resources" ON public.educational_resources;
DROP POLICY IF EXISTS "Admins full access to educational resources" ON public.educational_resources;
DROP POLICY IF EXISTS "portal_resources_public_read" ON public.educational_resources;
DROP POLICY IF EXISTS "portal_resources_admin" ON public.educational_resources;
DROP POLICY IF EXISTS "portal_resources_read_boundary" ON public.educational_resources;
DROP POLICY IF EXISTS "portal_resources_insert_boundary" ON public.educational_resources;
DROP POLICY IF EXISTS "portal_resources_update_boundary" ON public.educational_resources;
DROP POLICY IF EXISTS "portal_resources_delete_boundary" ON public.educational_resources;
CREATE POLICY "portal_resources_public_read"
  ON public.educational_resources FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED');
CREATE POLICY "portal_resources_admin"
  ON public.educational_resources FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_resources_read_boundary"
  ON public.educational_resources AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED' OR public.is_admin());
CREATE POLICY "portal_resources_insert_boundary"
  ON public.educational_resources AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (public.is_admin());
CREATE POLICY "portal_resources_update_boundary"
  ON public.educational_resources AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_resources_delete_boundary"
  ON public.educational_resources AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Public reads published proposals" ON public.proposals;
DROP POLICY IF EXISTS "Admins full access to proposals" ON public.proposals;
DROP POLICY IF EXISTS "portal_proposals_public_read" ON public.proposals;
DROP POLICY IF EXISTS "portal_proposals_admin" ON public.proposals;
DROP POLICY IF EXISTS "portal_proposals_read_boundary" ON public.proposals;
DROP POLICY IF EXISTS "portal_proposals_insert_boundary" ON public.proposals;
DROP POLICY IF EXISTS "portal_proposals_update_boundary" ON public.proposals;
DROP POLICY IF EXISTS "portal_proposals_delete_boundary" ON public.proposals;
CREATE POLICY "portal_proposals_public_read"
  ON public.proposals FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED');
CREATE POLICY "portal_proposals_admin"
  ON public.proposals FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_proposals_read_boundary"
  ON public.proposals AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED' OR public.is_admin());
CREATE POLICY "portal_proposals_insert_boundary"
  ON public.proposals AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (public.is_admin());
CREATE POLICY "portal_proposals_update_boundary"
  ON public.proposals AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "portal_proposals_delete_boundary"
  ON public.proposals AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (public.is_admin());

-- 8. Administrator profiles are readable by admins but never writable by app clients.
DROP POLICY IF EXISTS "Admins access admin_profiles" ON public.admin_profiles;
DROP POLICY IF EXISTS "portal_admin_profiles_read" ON public.admin_profiles;
DROP POLICY IF EXISTS "portal_admin_profiles_boundary" ON public.admin_profiles;
CREATE POLICY "portal_admin_profiles_read"
  ON public.admin_profiles FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "portal_admin_profiles_boundary"
  ON public.admin_profiles AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. Logs are admin-readable and append-only to authorized admins.
DROP POLICY IF EXISTS "Admins access broadcast_logs" ON public.broadcast_logs;
DROP POLICY IF EXISTS "Admins access audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "portal_broadcast_logs_read" ON public.broadcast_logs;
DROP POLICY IF EXISTS "portal_broadcast_logs_insert" ON public.broadcast_logs;
DROP POLICY IF EXISTS "portal_broadcast_logs_read_boundary" ON public.broadcast_logs;
DROP POLICY IF EXISTS "portal_broadcast_logs_insert_boundary" ON public.broadcast_logs;
CREATE POLICY "portal_broadcast_logs_read"
  ON public.broadcast_logs FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "portal_broadcast_logs_insert"
  ON public.broadcast_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND (prepared_by IS NULL OR prepared_by = (SELECT auth.uid())));
CREATE POLICY "portal_broadcast_logs_read_boundary"
  ON public.broadcast_logs AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (public.is_admin());
CREATE POLICY "portal_broadcast_logs_insert_boundary"
  ON public.broadcast_logs AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "portal_audit_logs_read" ON public.audit_logs;
DROP POLICY IF EXISTS "portal_audit_logs_insert" ON public.audit_logs;
DROP POLICY IF EXISTS "portal_audit_logs_read_boundary" ON public.audit_logs;
DROP POLICY IF EXISTS "portal_audit_logs_insert_boundary" ON public.audit_logs;
CREATE POLICY "portal_audit_logs_read"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "portal_audit_logs_insert"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND (actor_id IS NULL OR actor_id = (SELECT auth.uid())));
CREATE POLICY "portal_audit_logs_read_boundary"
  ON public.audit_logs AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (public.is_admin());
CREATE POLICY "portal_audit_logs_insert_boundary"
  ON public.audit_logs AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (public.is_admin());

-- 10. Storage is private; only published rows may be signed/read by the public.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('educational-pdfs', 'educational-pdfs', false, 20971520, ARRAY['application/pdf']),
  ('announcement-media', 'announcement-media', false, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can read storage assets" ON storage.objects;
DROP POLICY IF EXISTS "Admins can manage storage assets" ON storage.objects;
DROP POLICY IF EXISTS "portal_storage_published_read" ON storage.objects;
DROP POLICY IF EXISTS "portal_storage_admin_manage" ON storage.objects;
DROP POLICY IF EXISTS "portal_storage_read_boundary" ON storage.objects;
DROP POLICY IF EXISTS "portal_storage_write_boundary" ON storage.objects;
CREATE POLICY "portal_storage_published_read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    (
      bucket_id = 'announcement-media'
      AND (
        public.is_admin()
        OR EXISTS (
          SELECT 1
          FROM public.announcements AS announcement
          WHERE announcement.status = 'PUBLISHED'
            AND (
              announcement.image_url = name
              OR announcement.attachment_url = name
            )
        )
      )
    )
    OR (
      bucket_id = 'educational-pdfs'
      AND (
        public.is_admin()
        OR EXISTS (
          SELECT 1
          FROM public.educational_resources AS resource
          WHERE resource.status = 'PUBLISHED'
            AND resource.pdf_url = name
        )
        OR EXISTS (
          SELECT 1
          FROM public.proposals AS proposal
          WHERE proposal.status = 'PUBLISHED'
            AND proposal.pdf_url = name
        )
      )
    )
  );
CREATE POLICY "portal_storage_admin_manage"
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id IN ('announcement-media', 'educational-pdfs')
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id IN ('announcement-media', 'educational-pdfs')
    AND public.is_admin()
  );
CREATE POLICY "portal_storage_read_boundary"
  ON storage.objects AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    bucket_id NOT IN ('announcement-media', 'educational-pdfs')
    OR public.is_admin()
    OR (
      bucket_id = 'announcement-media'
      AND EXISTS (
        SELECT 1
        FROM public.announcements AS announcement
        WHERE announcement.status = 'PUBLISHED'
          AND (
            announcement.image_url = name
            OR announcement.attachment_url = name
          )
      )
    )
    OR (
      bucket_id = 'educational-pdfs'
      AND (
        EXISTS (
          SELECT 1
          FROM public.educational_resources AS resource
          WHERE resource.status = 'PUBLISHED'
            AND resource.pdf_url = name
        )
        OR EXISTS (
          SELECT 1
          FROM public.proposals AS proposal
          WHERE proposal.status = 'PUBLISHED'
            AND proposal.pdf_url = name
        )
      )
    )
  );
CREATE POLICY "portal_storage_write_boundary"
  ON storage.objects AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (
    bucket_id NOT IN ('announcement-media', 'educational-pdfs')
    OR public.is_admin()
  )
  WITH CHECK (
    bucket_id NOT IN ('announcement-media', 'educational-pdfs')
    OR public.is_admin()
  );
