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
    IF NEW.reviewer_id IS NOT NULL
       AND private.project_role(NEW.reviewer_id, NEW.project_id) IS NULL THEN
      RAISE EXCEPTION 'Approval reviewers must be members of the project';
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