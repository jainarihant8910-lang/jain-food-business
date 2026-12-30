-- CBS digital diary: lesson topics and homework
create table if not exists public.diary_entries(
 id uuid primary key default gen_random_uuid(),
 entry_date date not null,
 class_name text not null,
 subject text not null,
 topic text not null,
 homework text not null default '',
 due_date date,
 teacher_user_id uuid not null references auth.users(id),
 created_by uuid not null references auth.users(id),
 status text not null default 'draft' check(status in ('draft','published')),
 published_by uuid references auth.users(id),
 published_at timestamptz,
 created_at timestamptz not null default now(),
 check(due_date is null or due_date>=entry_date)
);
create index if not exists diary_entries_class_date_idx on public.diary_entries(class_name,entry_date desc);
create index if not exists diary_entries_teacher_date_idx on public.diary_entries(teacher_user_id,entry_date desc);
alter table public.diary_entries enable row level security;
drop policy if exists "staff read diary by role" on public.diary_entries;
create policy "staff read diary by role" on public.diary_entries for select to authenticated
using(
 (public.cbs_staff_role()='teacher' and teacher_user_id=auth.uid())
 or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office','admissions')
);
drop policy if exists "assigned teachers create diary drafts" on public.diary_entries;
create policy "assigned teachers create diary drafts" on public.diary_entries for insert to authenticated
with check(
 status='draft' and created_by=auth.uid() and (
  (public.cbs_staff_role()='teacher' and teacher_user_id=auth.uid())
  or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2')
 ) and exists(
  select 1 from public.teacher_class_assignments a
  where a.teacher_user_id=diary_entries.teacher_user_id
  and a.class_name=diary_entries.class_name and a.active=true
 )
);
drop policy if exists "leaders publish diary" on public.diary_entries;
create policy "leaders publish diary" on public.diary_entries for update to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal'))
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal'));
grant select,insert,update on public.diary_entries to authenticated;

-- Restrict diary updates to the publication metadata columns.
revoke update on public.diary_entries from authenticated;
grant update(status,published_by,published_at) on public.diary_entries to authenticated;
create or replace function public.cbs_guard_diary_transition()
returns trigger language plpgsql set search_path=public
as $$
begin
 if old.status='draft' and new.status in ('draft','published')
   and public.cbs_staff_role() in ('super_admin','principal','vice_principal') then
  return new;
 end if;
 raise exception 'invalid_diary_transition' using errcode='42501';
end;
$$;
drop trigger if exists cbs_diary_transition_guard on public.diary_entries;
create trigger cbs_diary_transition_guard before update on public.diary_entries
for each row execute function public.cbs_guard_diary_transition();
