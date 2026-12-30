-- Server-side timetable version snapshots and controlled rollback.
create table if not exists public.timetable_versions (
 id uuid primary key default gen_random_uuid(),
 label text not null check (char_length(label) between 1 and 120),
 snapshot jsonb not null check (jsonb_typeof(snapshot)='array'),
 entry_count integer not null default 0 check (entry_count>=0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create index if not exists timetable_versions_created_idx on public.timetable_versions(created_at desc);
alter table public.timetable_versions enable row level security;
drop policy if exists "timetable managers read versions" on public.timetable_versions;
create policy "timetable managers read versions" on public.timetable_versions
 for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
drop policy if exists "timetable editors create versions" on public.timetable_versions;
create policy "timetable editors create versions" on public.timetable_versions
 for insert to authenticated with check (created_by=auth.uid() and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant select,insert on public.timetable_versions to authenticated;
