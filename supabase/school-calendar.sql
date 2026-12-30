create table if not exists public.school_events(
 id uuid primary key default gen_random_uuid(), title text not null,
 category text not null check(category in ('Holiday','Examination','School Event','Meeting','Academic Deadline','Activity','Other')),
 date_from date not null,date_to date not null check(date_to>=date_from),
 start_time time,end_time time,audience text not null default 'Whole school',
 venue text not null default '',description text not null default '',
 status text not null default 'draft' check(status in ('draft','published')),
 created_by uuid not null references auth.users(id),published_by uuid references auth.users(id),
 published_at timestamptz,created_at timestamptz not null default now(),
 check(start_time is null or end_time is null or end_time>start_time)
);
create index if not exists school_events_dates_idx on public.school_events(date_from,date_to);
alter table public.school_events enable row level security;
drop policy if exists "staff read school events" on public.school_events;
create policy "staff read school events" on public.school_events for select to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office','admissions'));
drop policy if exists "authorised staff create event drafts" on public.school_events;
create policy "authorised staff create event drafts" on public.school_events for insert to authenticated
with check(status='draft' and created_by=auth.uid() and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office','admissions'));
drop policy if exists "leaders publish school events" on public.school_events;
create policy "leaders publish school events" on public.school_events for update to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal'))
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal'));
grant select,insert,update on public.school_events to authenticated;
revoke update on public.school_events from authenticated;
grant update(status,published_by,published_at) on public.school_events to authenticated;
create or replace function public.cbs_guard_school_event_transition()
returns trigger language plpgsql set search_path=public as $$
begin
 if old.status='draft' and new.status in ('draft','published')
 and public.cbs_staff_role() in ('super_admin','principal','vice_principal') then return new; end if;
 raise exception 'invalid_school_event_transition' using errcode='42501';
end; $$;
drop trigger if exists cbs_school_event_transition_guard on public.school_events;
create trigger cbs_school_event_transition_guard before update on public.school_events
for each row execute function public.cbs_guard_school_event_transition();
