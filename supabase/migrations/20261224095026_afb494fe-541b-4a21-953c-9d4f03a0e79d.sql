DROP POLICY IF EXISTS "Editors create documents" ON public.documents;
DROP POLICY IF EXISTS "Staff can create documents" ON public.documents;
CREATE POLICY "Staff can create documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (private.is_staff(auth.uid()) AND private.can_edit_project(auth.uid(), project_id));

CREATE OR REPLACE FUNCTION public.guard_document_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IN ('approved'::public.document_status, 'rejected'::public.document_status)
       AND current_setting('app.approval_sync', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'New documents cannot be created with approved or rejected status directly';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status IN ('approved'::public.document_status, 'rejected'::public.document_status)
       AND current_setting('app.approval_sync', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'Document approval or rejection must go through the approvals workflow';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS documents_guard_status ON public.documents;
CREATE TRIGGER documents_guard_status
  BEFORE INSERT OR UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.guard_document_status();

CREATE OR REPLACE FUNCTION public.prepare_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT project_id INTO NEW.project_id FROM public.documents WHERE id = NEW.document_id;
    NEW.requested_by := auth.uid();
    IF NEW.reviewer_id IS NOT NULL AND NEW.reviewer_id = NEW.requested_by THEN
      RAISE EXCEPTION 'An approval requester cannot assign themselves as reviewer';
    END IF;
    NEW.status := 'pending';
    NEW.decided_by := NULL;
    NEW.decided_at := NULL;
  ELSE
    NEW.document_id := OLD.document_id;
    NEW.version_id := OLD.version_id;
    NEW.project_id := OLD.project_id;
    NEW.requested_by := OLD.requested_by;
    NEW.reviewer_id := OLD.reviewer_id;
    NEW.request_note := OLD.request_note;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF OLD.requested_by = auth.uid() THEN
        RAISE EXCEPTION 'An approval requester cannot decide their own approval';
      END IF;
      NEW.decided_by := auth.uid();
      NEW.decided_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP POLICY IF EXISTS "Editors request approvals" ON public.approvals;
CREATE POLICY "Editors request approvals" ON public.approvals
  FOR INSERT TO authenticated
  WITH CHECK (
    private.can_edit_document(auth.uid(), document_id)
    AND requested_by = auth.uid()
    AND reviewer_id IS DISTINCT FROM auth.uid()
  );

DROP POLICY IF EXISTS "Managers or assigned reviewer decide" ON public.approvals;
CREATE POLICY "Managers or assigned reviewer decide" ON public.approvals
  FOR UPDATE TO authenticated
  USING (
    requested_by IS DISTINCT FROM auth.uid()
    AND (private.can_manage_project(auth.uid(), project_id) OR reviewer_id = auth.uid())
  )
  WITH CHECK (
    requested_by IS DISTINCT FROM auth.uid()
    AND (private.can_manage_project(auth.uid(), project_id) OR reviewer_id = auth.uid())
  );