-- 1. Remove first-user admin bootstrap from handle_new_user()
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, full_name, email, company)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'company', '')
  )
  on conflict (id) do nothing;
  return new;
end $function$;

-- 2. Prevent editors from directly marking documents approved or rejected outside the approvals workflow
CREATE OR REPLACE FUNCTION public.sync_document_on_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform set_config('app.approval_sync', 'on', true);
  if tg_op = 'INSERT' then
    update public.documents set status = 'in_review' where id = new.document_id;
    if new.reviewer_id is not null
       and public.project_role(new.reviewer_id, new.project_id) = 'client' then
      update public.documents set client_visible = true where id = new.document_id;
    end if;
  elsif new.status is distinct from old.status then
    update public.documents
      set status = case new.status
        when 'approved' then 'approved'::public.document_status
        when 'rejected' then 'rejected'::public.document_status
        when 'changes_requested' then 'draft'::public.document_status
        else status end
      where id = new.document_id;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.guard_document_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if new.status is distinct from old.status
     and new.status in ('approved'::public.document_status, 'rejected'::public.document_status)
     and current_setting('app.approval_sync', true) is distinct from 'on' then
    raise exception 'Document approval or rejection must go through the approvals workflow';
  end if;
  return new;
end $function$;

DROP TRIGGER IF EXISTS documents_guard_status ON public.documents;
CREATE TRIGGER documents_guard_status
  BEFORE UPDATE ON public.documents
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_document_status();

-- 3. Restrict SECURITY DEFINER role/permission helper functions so authenticated callers cannot probe other users
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then false
    else exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
  end
$function$;

CREATE OR REPLACE FUNCTION public.project_role(_user_id uuid, _project_id uuid)
 RETURNS public.project_member_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and pg_trigger_depth() = 0
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then null::public.project_member_role
    else (select member_role from public.project_members where user_id = _user_id and project_id = _project_id)
  end
$function$;

CREATE OR REPLACE FUNCTION public.can_view_project(_user_id uuid, _project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then false
    else (
      public.has_role(_user_id, 'admin')
      or exists (select 1 from public.project_members where user_id = _user_id and project_id = _project_id)
    )
  end
$function$;

CREATE OR REPLACE FUNCTION public.can_edit_project(_user_id uuid, _project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then false
    else (
      public.has_role(_user_id, 'admin')
      or exists (select 1 from public.project_members
                 where user_id = _user_id and project_id = _project_id and member_role in ('manager', 'editor'))
    )
  end
$function$;

CREATE OR REPLACE FUNCTION public.can_manage_project(_user_id uuid, _project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then false
    else (
      public.has_role(_user_id, 'admin')
      or exists (select 1 from public.project_members
                 where user_id = _user_id and project_id = _project_id and member_role = 'manager')
    )
  end
$function$;

CREATE OR REPLACE FUNCTION public.can_view_document(_user_id uuid, _document_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then false
    else exists (
      select 1 from public.documents d
      where d.id = _document_id
        and (
          public.has_role(_user_id, 'admin')
          or public.project_role(_user_id, d.project_id) in ('manager', 'editor', 'viewer')
          or (public.project_role(_user_id, d.project_id) = 'client' and d.client_visible)
        )
    )
  end
$function$;

CREATE OR REPLACE FUNCTION public.can_edit_document(_user_id uuid, _document_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null
      and _user_id is distinct from auth.uid()
      and not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    then false
    else exists (
      select 1 from public.documents d
      where d.id = _document_id and public.can_edit_project(_user_id, d.project_id)
    )
  end
$function$;