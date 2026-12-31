-- CBS role hardening: enforce approval boundaries in PostgreSQL as well as API routes.
-- This migration is safe to re-run.

-- Leave decisions are leadership-only. Timetable admins may view but not decide.
drop policy if exists "leaders review leave" on public.staff_leave_requests;
create policy "leaders review leave" on public.staff_leave_requests
for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal'));

revoke update on public.staff_leave_requests from authenticated;
grant update(status,reviewed_by,reviewed_at) on public.staff_leave_requests to authenticated;

create or replace function public.cbs_guard_staff_leave_transition()
returns trigger language plpgsql set search_path=public
as $$
declare v_role text := public.cbs_staff_role();
begin
  if new.staff_user_id <> old.staff_user_id
    or new.leave_type <> old.leave_type
    or new.date_from <> old.date_from
    or new.date_to <> old.date_to
    or new.reason <> old.reason then
    raise exception 'leave_request_fields_are_immutable' using errcode='42501';
  end if;
  if old.status='pending'
    and new.status in ('approved','rejected')
    and v_role in ('super_admin','principal','vice_principal')
    and new.reviewed_by=auth.uid()
    and new.reviewed_at is not null then
    return new;
  end if;
  if old.status='approved'
    and new.status='cancelled'
    and v_role in ('super_admin','principal','vice_principal')
    and new.reviewed_by=auth.uid()
    and new.reviewed_at is not null then
    return new;
  end if;
  raise exception 'invalid_or_unauthorised_leave_transition' using errcode='42501';
end;
$$;
drop trigger if exists cbs_staff_leave_transition_guard on public.staff_leave_requests;
create trigger cbs_staff_leave_transition_guard
before update on public.staff_leave_requests
for each row execute function public.cbs_guard_staff_leave_transition();

-- Substitution approvals: Timetable Admin 2 can prepare requests but cannot approve.
drop policy if exists "substitution approvers update" on public.substitution_assignments;
create policy "substitution approvers update" on public.substitution_assignments
for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'));

revoke update on public.substitution_assignments from authenticated;
grant update(status,approved_by,approved_at) on public.substitution_assignments to authenticated;

create or replace function public.cbs_guard_substitution_transition()
returns trigger language plpgsql set search_path=public
as $$
declare v_role text := public.cbs_staff_role();
begin
  if new.duty_date <> old.duty_date
    or new.timetable_entry_id <> old.timetable_entry_id
    or new.absent_teacher_user_id <> old.absent_teacher_user_id
    or new.substitute_teacher_user_id <> old.substitute_teacher_user_id
    or new.class_name <> old.class_name
    or new.subject <> old.subject
    or new.period <> old.period
    or new.start_time <> old.start_time
    or new.end_time <> old.end_time
    or new.room is distinct from old.room
    or new.reason <> old.reason
    or new.created_by <> old.created_by then
    raise exception 'substitution_assignment_fields_are_immutable' using errcode='42501';
  end if;
  if old.status='pending' and new.status in ('approved','rejected')
    and v_role in ('super_admin','vice_principal','timetable_admin_1')
    and new.approved_by=auth.uid() then
    if new.status='approved' and new.approved_at is not null then return new; end if;
    if new.status='rejected' and new.approved_at is null then return new; end if;
  end if;
  if new.status='cancelled'
    and ((old.status='pending' and v_role in ('super_admin','vice_principal','timetable_admin_1','principal'))
      or (old.status='approved' and v_role in ('super_admin','vice_principal','timetable_admin_1','principal')))
    and new.approved_by=auth.uid()
    and new.approved_at is null then
    return new;
  end if;
  raise exception 'invalid_or_unauthorised_substitution_transition' using errcode='42501';
end;
$$;
drop trigger if exists cbs_substitution_transition_guard on public.substitution_assignments;
create trigger cbs_substitution_transition_guard
before update on public.substitution_assignments
for each row execute function public.cbs_guard_substitution_transition();

-- Restrict the exposed SECURITY DEFINER helpers.
-- cbs_staff_role() must remain callable by authenticated staff because RLS
-- policies use it; it only returns the caller's own active staff role.
revoke execute on function public.cbs_staff_role() from public, anon;
grant execute on function public.cbs_staff_role() to authenticated;

-- Fee payment RPC has its own authenticated staff-role check and is used by
-- the server route with a staff access token. It is not a public RPC.
revoke execute on function public.cbs_record_fee_payment(uuid,numeric,text,text) from public, anon;
grant execute on function public.cbs_record_fee_payment(uuid,numeric,text,text) to authenticated;
