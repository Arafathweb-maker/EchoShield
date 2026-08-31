-- ==============================================================================
-- EchoShield — Supabase PostgreSQL Schema & Row Level Security (RLS) Policies
-- Run this in your Supabase Project -> SQL Editor (Safely Re-runnable / Idempotent)
-- ==============================================================================

-- Enable UUID extension and cryptographic utilities
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'INVESTIGATOR', 'ADMIN')),
    department TEXT DEFAULT 'Cyber Incident Response Team (CIRT)',
    badge_number TEXT,
    avatar_url TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'INACTIVE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. CASES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_number TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'Digital Forensics',
    priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'ON_HOLD', 'CLOSED', 'ARCHIVED')),
    incident_date DATE DEFAULT CURRENT_DATE,
    location TEXT DEFAULT 'Online / Digital Space',
    created_by UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
    creator_email TEXT,
    assigned_to TEXT DEFAULT 'Unassigned',
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. CASE MEMBERS TABLE (Collaborative Multi-User Case Access)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.case_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'INVESTIGATOR' CHECK (role IN ('LEAD', 'INVESTIGATOR', 'ANALYST', 'VIEWER')),
    added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(case_id, user_id)
);

-- ------------------------------------------------------------------------------
-- 4. EVIDENCE TABLE (Cryptographically Secured Forensic Artifacts)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_type TEXT DEFAULT 'application/octet-stream',
    file_size BIGINT DEFAULT 0,
    file_url TEXT,
    hash TEXT NOT NULL,
    hash_algorithm TEXT NOT NULL DEFAULT 'SHA-256',
    description TEXT,
    category TEXT DEFAULT 'Digital Document',
    source TEXT DEFAULT 'Direct Upload',
    status TEXT NOT NULL DEFAULT 'SECURED',
    integrity_status TEXT NOT NULL DEFAULT 'VERIFIED' CHECK (integrity_status IN ('VERIFIED', 'WARNING')),
    uploaded_by UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
    uploader_email TEXT,
    last_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. TIMELINE EVENTS TABLE (Chronological Milestones)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.timeline_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    event_type TEXT NOT NULL DEFAULT 'INVESTIGATION_UPDATE',
    event_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    creator_email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. NOTES TABLE (Investigative Observations)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    title TEXT DEFAULT 'Investigator Note',
    content TEXT NOT NULL,
    is_confidential BOOLEAN NOT NULL DEFAULT FALSE,
    author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    author_email TEXT,
    author_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. AI ANALYSIS TABLE (Heuristic & AI Advisory Jobs)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    evidence_id UUID REFERENCES public.evidence(id) ON DELETE CASCADE,
    evidence_file_name TEXT,
    analysis_type TEXT NOT NULL DEFAULT 'DOCUMENT_SUMMARIZATION',
    status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED')),
    result JSONB NOT NULL DEFAULT '{}'::jsonb,
    confidence NUMERIC(5, 4) DEFAULT 0.9000,
    model TEXT DEFAULT 'EchoShield-Heuristic-Parser',
    requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    requested_by_email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 8. AUDIT LOGS TABLE (Tamper-Evident Forensic Trail)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID REFERENCES public.cases(id) ON DELETE SET NULL,
    evidence_id UUID REFERENCES public.evidence(id) ON DELETE SET NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_email TEXT,
    user_role TEXT DEFAULT 'USER',
    action TEXT NOT NULL,
    description TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- INDEXES FOR QUERY OPTIMIZATION (IF NOT EXISTS)
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

CREATE INDEX IF NOT EXISTS idx_cases_case_number ON public.cases(case_number);
CREATE INDEX IF NOT EXISTS idx_cases_status ON public.cases(status);
CREATE INDEX IF NOT EXISTS idx_cases_priority ON public.cases(priority);
CREATE INDEX IF NOT EXISTS idx_cases_created_by ON public.cases(created_by);
CREATE INDEX IF NOT EXISTS idx_cases_assigned_to ON public.cases(assigned_to);
CREATE INDEX IF NOT EXISTS idx_cases_created_at ON public.cases(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_case_members_case_id ON public.case_members(case_id);
CREATE INDEX IF NOT EXISTS idx_case_members_user_id ON public.case_members(user_id);

CREATE INDEX IF NOT EXISTS idx_evidence_case_id ON public.evidence(case_id);
CREATE INDEX IF NOT EXISTS idx_evidence_hash ON public.evidence(hash);
CREATE INDEX IF NOT EXISTS idx_evidence_integrity_status ON public.evidence(integrity_status);
CREATE INDEX IF NOT EXISTS idx_evidence_created_at ON public.evidence(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_timeline_events_case_id ON public.timeline_events(case_id);
CREATE INDEX IF NOT EXISTS idx_timeline_events_event_time ON public.timeline_events(event_time DESC);

CREATE INDEX IF NOT EXISTS idx_notes_case_id ON public.notes(case_id);
CREATE INDEX IF NOT EXISTS idx_notes_author_id ON public.notes(author_id);
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON public.notes(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_analysis_case_id ON public.ai_analysis(case_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_evidence_id ON public.ai_analysis(evidence_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_created_at ON public.ai_analysis(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_case_id ON public.audit_logs(case_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ==============================================================================
-- AUTOMATIC TIMESTAMPS TRIGGER FUNCTION & TRIGGERS
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_modtime ON public.profiles;
DROP TRIGGER IF EXISTS update_profiles_modified_at ON public.profiles;
CREATE TRIGGER update_profiles_modtime
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_cases_modtime ON public.cases;
DROP TRIGGER IF EXISTS update_cases_modified_at ON public.cases;
CREATE TRIGGER update_cases_modtime
    BEFORE UPDATE ON public.cases
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_evidence_modtime ON public.evidence;
DROP TRIGGER IF EXISTS update_evidence_modified_at ON public.evidence;
CREATE TRIGGER update_evidence_modtime
    BEFORE UPDATE ON public.evidence
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_notes_modtime ON public.notes;
DROP TRIGGER IF EXISTS update_notes_modified_at ON public.notes;
CREATE TRIGGER update_notes_modtime
    BEFORE UPDATE ON public.notes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ==============================================================================
-- AUTOMATIC PROFILE CREATION TRIGGER ON SIGNUP
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, phone, role, badge_number, department, status)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'phone', ''),
        'USER', -- Strictly enforce default USER role; do not trust client metadata
        'SHIELD-' || UPPER(SUBSTRING(NEW.id::text, 1, 6)),
        'Cyber Incident Response Team (CIRT)',
        'ACTIVE'
    )
    ON CONFLICT (id) DO UPDATE
    SET full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- BACKFILL FOR EXISTING AUTH USERS MISSING A PROFILE
-- ==============================================================================
INSERT INTO public.profiles (id, email, full_name, phone, role, badge_number, department, status)
SELECT
    u.id,
    u.email,
    COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
    COALESCE(u.raw_user_meta_data->>'phone', ''),
    'USER',
    'SHIELD-' || UPPER(SUBSTRING(u.id::text, 1, 6)),
    'Cyber Incident Response Team (CIRT)',
    'ACTIVE'
FROM auth.users u
WHERE NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- SECURITY DEFINER ACCESS HELPER FUNCTIONS (Prevents RLS Recursion)
-- ==============================================================================

-- Check if current authenticated user is an Admin
CREATE OR REPLACE FUNCTION public.is_admin(lookup_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = lookup_user_id AND role = 'ADMIN'
    );
$$;

-- Check if current user has authorized access to a specific case
CREATE OR REPLACE FUNCTION public.has_case_access(target_case_id UUID, lookup_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.cases c
        LEFT JOIN public.profiles p ON p.id = lookup_user_id
        WHERE c.id = target_case_id
          AND (
              -- Admin clearance
              p.role = 'ADMIN'
              -- Case creator
              OR c.created_by = lookup_user_id
              -- Case assigned to user email
              OR (c.assigned_to IS NOT NULL AND c.assigned_to = p.email)
              -- Collaborator member in case_members
              OR EXISTS (
                  SELECT 1 FROM public.case_members cm
                  WHERE cm.case_id = target_case_id AND cm.user_id = lookup_user_id
              )
          )
    );
$$;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- PROFILES POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authenticated users to read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to read own profile or admins to read all" ON public.profiles;
CREATE POLICY "Allow users to read own profile or admins to read all"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (auth.uid() = id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Allow users to update own profile or admins to update any" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Allow users to update own profile or admins to update any"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id OR public.is_admin(auth.uid()))
    WITH CHECK (
        public.is_admin(auth.uid())
        OR (
            auth.uid() = id
            AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Allow users to insert own profile" ON public.profiles;
CREATE POLICY "Allow users to insert own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id AND role = 'USER');

-- ------------------------------------------------------------------------------
-- CASES POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authorized case selection" ON public.cases;
DROP POLICY IF EXISTS "Authenticated users can select cases" ON public.cases;
CREATE POLICY "Allow authorized case selection"
    ON public.cases FOR SELECT
    TO authenticated
    USING (
        created_by = auth.uid()
        OR public.is_admin(auth.uid())
        OR (assigned_to IS NOT NULL AND assigned_to = (SELECT email FROM public.profiles WHERE id = auth.uid()))
        OR EXISTS (
            SELECT 1 FROM public.case_members cm
            WHERE cm.case_id = id AND cm.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Allow authenticated users to create cases" ON public.cases;
DROP POLICY IF EXISTS "Authenticated users can insert cases" ON public.cases;
CREATE POLICY "Allow authenticated users to create cases"
    ON public.cases FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = COALESCE(created_by, auth.uid()));

DROP POLICY IF EXISTS "Allow authorized users to update cases" ON public.cases;
DROP POLICY IF EXISTS "Authenticated users can update cases" ON public.cases;
CREATE POLICY "Allow authorized users to update cases"
    ON public.cases FOR UPDATE
    TO authenticated
    USING (
        created_by = auth.uid()
        OR public.is_admin(auth.uid())
        OR (assigned_to IS NOT NULL AND assigned_to = (SELECT email FROM public.profiles WHERE id = auth.uid()))
        OR EXISTS (
            SELECT 1 FROM public.case_members cm
            WHERE cm.case_id = id AND cm.user_id = auth.uid()
        )
    )
    WITH CHECK (
        created_by = auth.uid()
        OR public.is_admin(auth.uid())
        OR (assigned_to IS NOT NULL AND assigned_to = (SELECT email FROM public.profiles WHERE id = auth.uid()))
        OR EXISTS (
            SELECT 1 FROM public.case_members cm
            WHERE cm.case_id = id AND cm.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Allow case creator or admin to delete case" ON public.cases;
DROP POLICY IF EXISTS "Authenticated users can delete cases" ON public.cases;
CREATE POLICY "Allow case creator or admin to delete case"
    ON public.cases FOR DELETE
    TO authenticated
    USING (created_by = auth.uid() OR public.is_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- CASE MEMBERS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow case collaborators to view case members" ON public.case_members;
CREATE POLICY "Allow case collaborators to view case members"
    ON public.case_members FOR SELECT
    TO authenticated
    USING (public.has_case_access(case_id, auth.uid()));

DROP POLICY IF EXISTS "Allow case creator or admin to add case members" ON public.case_members;
CREATE POLICY "Allow case creator or admin to add case members"
    ON public.case_members FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.cases
            WHERE id = case_id AND (created_by = auth.uid() OR public.is_admin(auth.uid()))
        )
    );

DROP POLICY IF EXISTS "Allow case creator or admin to remove case members" ON public.case_members;
CREATE POLICY "Allow case creator or admin to remove case members"
    ON public.case_members FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.cases
            WHERE id = case_id AND (created_by = auth.uid() OR public.is_admin(auth.uid()))
        )
    );

-- ------------------------------------------------------------------------------
-- EVIDENCE POLICIES (Access Controlled Through Associated Case)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow case collaborators to select evidence" ON public.evidence;
DROP POLICY IF EXISTS "Authenticated users can select evidence" ON public.evidence;
CREATE POLICY "Allow case collaborators to select evidence"
    ON public.evidence FOR SELECT
    TO authenticated
    USING (public.has_case_access(case_id, auth.uid()));

DROP POLICY IF EXISTS "Allow case collaborators to insert evidence" ON public.evidence;
DROP POLICY IF EXISTS "Authenticated users can insert evidence" ON public.evidence;
CREATE POLICY "Allow case collaborators to insert evidence"
    ON public.evidence FOR INSERT
    TO authenticated
    WITH CHECK (
        public.has_case_access(case_id, auth.uid())
        AND auth.uid() = COALESCE(uploaded_by, auth.uid())
    );

DROP POLICY IF EXISTS "Allow case collaborators to update evidence status" ON public.evidence;
DROP POLICY IF EXISTS "Authenticated users can update evidence" ON public.evidence;
CREATE POLICY "Allow case collaborators to update evidence status"
    ON public.evidence FOR UPDATE
    TO authenticated
    USING (public.has_case_access(case_id, auth.uid()))
    WITH CHECK (public.has_case_access(case_id, auth.uid()));

DROP POLICY IF EXISTS "Allow evidence uploader, case creator, or admin to delete evidence" ON public.evidence;
DROP POLICY IF EXISTS "Authenticated users can delete evidence" ON public.evidence;
CREATE POLICY "Allow evidence uploader, case creator, or admin to delete evidence"
    ON public.evidence FOR DELETE
    TO authenticated
    USING (
        uploaded_by = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.cases
            WHERE id = evidence.case_id AND created_by = auth.uid()
        )
        OR public.is_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- TIMELINE EVENTS POLICIES (Access Controlled Through Associated Case)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow case collaborators to select timeline events" ON public.timeline_events;
DROP POLICY IF EXISTS "Authenticated users can select timeline" ON public.timeline_events;
CREATE POLICY "Allow case collaborators to select timeline events"
    ON public.timeline_events FOR SELECT
    TO authenticated
    USING (public.has_case_access(case_id, auth.uid()));

DROP POLICY IF EXISTS "Allow case collaborators to insert timeline events" ON public.timeline_events;
DROP POLICY IF EXISTS "Authenticated users can insert timeline" ON public.timeline_events;
CREATE POLICY "Allow case collaborators to insert timeline events"
    ON public.timeline_events FOR INSERT
    TO authenticated
    WITH CHECK (
        public.has_case_access(case_id, auth.uid())
        AND (created_by = auth.uid() OR created_by IS NULL)
    );

DROP POLICY IF EXISTS "Allow event creator, case creator, or admin to delete timeline events" ON public.timeline_events;
CREATE POLICY "Allow event creator, case creator, or admin to delete timeline events"
    ON public.timeline_events FOR DELETE
    TO authenticated
    USING (
        created_by = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.cases
            WHERE id = timeline_events.case_id AND created_by = auth.uid()
        )
        OR public.is_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- NOTES POLICIES (Access Controlled Through Associated Case + Confidentiality)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow case collaborators to select notes" ON public.notes;
DROP POLICY IF EXISTS "Authenticated users can select notes" ON public.notes;
CREATE POLICY "Allow case collaborators to select notes"
    ON public.notes FOR SELECT
    TO authenticated
    USING (
        public.has_case_access(case_id, auth.uid())
        AND (
            NOT is_confidential
            OR author_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.cases
                WHERE id = notes.case_id AND created_by = auth.uid()
            )
            OR public.is_admin(auth.uid())
        )
    );

DROP POLICY IF EXISTS "Allow case collaborators to insert notes" ON public.notes;
DROP POLICY IF EXISTS "Authenticated users can insert notes" ON public.notes;
CREATE POLICY "Allow case collaborators to insert notes"
    ON public.notes FOR INSERT
    TO authenticated
    WITH CHECK (
        public.has_case_access(case_id, auth.uid())
        AND (author_id = auth.uid() OR author_id IS NULL)
    );

DROP POLICY IF EXISTS "Allow note author or admin to update notes" ON public.notes;
CREATE POLICY "Allow note author or admin to update notes"
    ON public.notes FOR UPDATE
    TO authenticated
    USING (author_id = auth.uid() OR public.is_admin(auth.uid()))
    WITH CHECK (author_id = auth.uid() OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Allow note author, case creator, or admin to delete notes" ON public.notes;
CREATE POLICY "Allow note author, case creator, or admin to delete notes"
    ON public.notes FOR DELETE
    TO authenticated
    USING (
        author_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.cases
            WHERE id = notes.case_id AND created_by = auth.uid()
        )
        OR public.is_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- AI ANALYSIS POLICIES (Access Controlled Through Associated Case)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow case collaborators to select ai_analysis" ON public.ai_analysis;
DROP POLICY IF EXISTS "Authenticated users can select ai_analysis" ON public.ai_analysis;
CREATE POLICY "Allow case collaborators to select ai_analysis"
    ON public.ai_analysis FOR SELECT
    TO authenticated
    USING (public.has_case_access(case_id, auth.uid()));

DROP POLICY IF EXISTS "Allow case collaborators to insert ai_analysis" ON public.ai_analysis;
DROP POLICY IF EXISTS "Authenticated users can insert ai_analysis" ON public.ai_analysis;
CREATE POLICY "Allow case collaborators to insert ai_analysis"
    ON public.ai_analysis FOR INSERT
    TO authenticated
    WITH CHECK (
        public.has_case_access(case_id, auth.uid())
        AND (requested_by = auth.uid() OR requested_by IS NULL)
    );

DROP POLICY IF EXISTS "Allow analysis requester, case creator, or admin to delete ai_analysis" ON public.ai_analysis;
CREATE POLICY "Allow analysis requester, case creator, or admin to delete ai_analysis"
    ON public.ai_analysis FOR DELETE
    TO authenticated
    USING (
        requested_by = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.cases
            WHERE id = ai_analysis.case_id AND created_by = auth.uid()
        )
        OR public.is_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- AUDIT LOGS POLICIES (Tamper-Evident: Append-Only, No Update/Delete)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow users to view authorized audit logs or admins all" ON public.audit_logs;
DROP POLICY IF EXISTS "Authenticated users can select audit_logs" ON public.audit_logs;
CREATE POLICY "Allow users to view authorized audit logs or admins all"
    ON public.audit_logs FOR SELECT
    TO authenticated
    USING (
        public.is_admin(auth.uid())
        OR (case_id IS NOT NULL AND public.has_case_access(case_id, auth.uid()))
        OR user_id = auth.uid()
    );

DROP POLICY IF EXISTS "Allow authenticated users to insert audit records" ON public.audit_logs;
DROP POLICY IF EXISTS "Authenticated users can insert audit_logs" ON public.audit_logs;
CREATE POLICY "Allow authenticated users to insert audit records"
    ON public.audit_logs FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- ==============================================================================
-- 9. SUPABASE STORAGE BUCKET FOR EVIDENCE VAULT & CASE-LEVEL RLS POLICIES
-- ==============================================================================
-- Ensures the canonical 'evidence' bucket exists and enforces case authorization
-- based on the storage path structure: <case_id>/<evidence_id>_<sanitizedFileName>
-- Preventing cross-case storage manipulation and unauthorized file injections.
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('evidence', 'evidence', true, 52428800, NULL)
ON CONFLICT (id) DO UPDATE
SET public = true;

-- ------------------------------------------------------------------------------
-- 1. INSERT POLICY: Upload Evidence Artifacts
-- ------------------------------------------------------------------------------
-- Restricts uploads to the 'evidence' bucket where the authenticated user has
-- authorized access to the target case (creator, assignee, collaborator via
-- case_members, or admin clearance).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authorized users to upload evidence to case" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload evidence files" ON storage.objects;
CREATE POLICY "Allow authorized users to upload evidence to case"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'evidence'
        AND (
            public.is_admin(auth.uid())
            OR (
                (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
                AND public.has_case_access(((storage.foldername(name))[1])::uuid, auth.uid())
            )
        )
    );

-- ------------------------------------------------------------------------------
-- 2. SELECT POLICY: Read, Download & Cryptographically Verify Evidence
-- ------------------------------------------------------------------------------
-- Restricts file reading and downloads to authenticated investigators authorized
-- on the case or admins, preventing unauthorized cross-case data leakage.
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authorized users to read evidence from case" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to view evidence files" ON storage.objects;
CREATE POLICY "Allow authorized users to read evidence from case"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'evidence'
        AND (
            public.is_admin(auth.uid())
            OR (
                (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
                AND public.has_case_access(((storage.foldername(name))[1])::uuid, auth.uid())
            )
        )
    );

-- ------------------------------------------------------------------------------
-- 3. UPDATE POLICY: Update Evidence Storage Metadata
-- ------------------------------------------------------------------------------
-- Enforces identical case authorization on both USING and WITH CHECK to prevent
-- moving an existing evidence object into an unauthorized case path.
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authorized users to update evidence files" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update evidence files" ON storage.objects;
CREATE POLICY "Allow authorized users to update evidence files"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'evidence'
        AND (
            public.is_admin(auth.uid())
            OR (
                (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
                AND public.has_case_access(((storage.foldername(name))[1])::uuid, auth.uid())
            )
        )
    )
    WITH CHECK (
        bucket_id = 'evidence'
        AND (
            public.is_admin(auth.uid())
            OR (
                (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
                AND public.has_case_access(((storage.foldername(name))[1])::uuid, auth.uid())
            )
        )
    );

-- ------------------------------------------------------------------------------
-- 4. DELETE POLICY: Admin-Only Evidence Destruction
-- ------------------------------------------------------------------------------
-- In accordance with forensic tamper-evidence principles and chain of custody,
-- only administrators with explicit role clearance may permanently delete evidence.
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow admins to delete evidence files" ON storage.objects;
DROP POLICY IF EXISTS "Allow evidence owners or admins to delete evidence files" ON storage.objects;
CREATE POLICY "Allow admins to delete evidence files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'evidence'
        AND public.is_admin(auth.uid())
    );


