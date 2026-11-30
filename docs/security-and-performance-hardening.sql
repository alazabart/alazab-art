-- =============================================================================
-- ALAZAB ART — Security & Performance Hardening SQL
-- Run this script in Supabase SQL Editor (or via Lovable database schema change).
-- NOTE: Per AGENTS.md, supabase/migrations/ is managed by Lovable, so this
-- hardened SQL is provided here for controlled execution.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SECURITY HARDENING: Lock down SECURITY DEFINER helper functions
--    Prevent arbitrary user/project enumeration via direct PostgREST RPC calls.
--    Note: Application server functions (classify.functions.ts, daftra.functions.ts)
--    have already been refactored to query user_roles / project_members directly.
--    We also enforce auth.uid() = _user_id inside each helper so even if invoked
--    within RLS policies by authenticated users, callers can never probe other UIDs.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NOT NULL AND _user_id <> auth.uid() THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = _role
    )
  END
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NOT NULL AND _user_id <> auth.uid() THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role IN ('admin', 'staff')
    )
  END
$$;

CREATE OR REPLACE FUNCTION public.project_role(_project_id uuid, _user_id uuid)
RETURNS public.project_member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NOT NULL AND _user_id <> auth.uid() THEN NULL
    ELSE (
      SELECT member_role FROM public.project_members
      WHERE project_id = _project_id AND user_id = _user_id
    )
  END
$$;

-- Revoke anonymous RPC exposure completely
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.project_role(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_view_project(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_edit_project(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_manage_project(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_view_document(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_edit_document(uuid, uuid) FROM PUBLIC, anon;

-- -----------------------------------------------------------------------------
-- 2. PERFORMANCE HARDENING: Missing Foreign-Key & High-Traffic B-Tree Indexes
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_approvals_document_id
  ON public.approvals (document_id);

CREATE INDEX IF NOT EXISTS idx_approvals_version_id
  ON public.approvals (version_id);

CREATE INDEX IF NOT EXISTS idx_approvals_reviewer_status
  ON public.approvals (reviewer_id, status);

CREATE INDEX IF NOT EXISTS idx_document_versions_project_id
  ON public.document_versions (project_id);

CREATE INDEX IF NOT EXISTS idx_document_versions_doc_ver_desc
  ON public.document_versions (document_id, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_documents_project_archived_updated
  ON public.documents (project_id, archived_at, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_documents_tags_gin
  ON public.documents USING gin (tags);

CREATE INDEX IF NOT EXISTS idx_folders_parent_id
  ON public.folders (parent_id);

CREATE INDEX IF NOT EXISTS idx_project_members_user_id
  ON public.project_members (user_id);

CREATE INDEX IF NOT EXISTS idx_share_links_document_id
  ON public.share_links (document_id);

CREATE INDEX IF NOT EXISTS idx_share_links_project_id
  ON public.share_links (project_id);

CREATE INDEX IF NOT EXISTS idx_share_links_version_id
  ON public.share_links (version_id);

CREATE INDEX IF NOT EXISTS idx_daftra_invoices_kind_issue_date
  ON public.daftra_invoices (kind, issue_date DESC);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_conversations_last_message_at
  ON public.conversations (last_message_at DESC NULLS LAST);
