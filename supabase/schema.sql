-- CBS Public School backend schema
-- Run in the Supabase SQL Editor for the CBS project.
-- Staff auth users must be invited/created by an authorised school administrator.
create extension if not exists pgcrypto;

create table if not exists public.staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','teacher','admissions','office')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.admission_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CBS-ENQ-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  parent_name text not null check (char_length(parent_name) between 1 and 120),
  student_name text not null check (char_length(student_name) between 1 and 120),
  class_requested text not null check (char_length(class_requested) between 1 and 30),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  status text not null default 'new' check (status in ('new','contacted','converted','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.admission_applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CBS-APP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  student_name text not null,
  date_of_birth date not null,
  class_requested text not null,
  parent_name text not null,
  phone text not null check (phone ~ '^[0-9]{10}$'),
  email text,
  address text not null,
  documents_ready jsonb not null default '[]'::jsonb,
  status text not null default 'received' check (status in ('received','under_review','shortlisted','offer_made','admitted','rejected','withdrawn')),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  admission_number text not null unique,
  full_name text not null,
  date_of_birth date,
  class_name text not null,
  section text,
  guardian_name text,
  guardian_phone text,
  address text,
  status text not null default 'active' check (status in ('active','withdrawn','transferred','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.cbs_staff_role()
returns text language sql stable security definer set search_path = public
as $$ select role from public.staff_profiles where user_id = auth.uid() and active = true limit 1 $$;

alter table public.staff_profiles enable row level security;
alter table public.admission_enquiries enable row level security;
alter table public.admission_applications enable row level security;
alter table public.students enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists "staff read own profile" on public.staff_profiles;
create policy "staff read own profile" on public.staff_profiles for select to authenticated using (user_id = auth.uid());
drop policy if exists "super admin manage staff profiles" on public.staff_profiles;
create policy "super admin manage staff profiles" on public.staff_profiles for all to authenticated using (public.cbs_staff_role() = 'super_admin') with check (public.cbs_staff_role() = 'super_admin');

drop policy if exists "public submit enquiry" on public.admission_enquiries;
create policy "public submit enquiry" on public.admission_enquiries for insert to anon, authenticated with check (status = 'new');
drop policy if exists "admissions staff read enquiries" on public.admission_enquiries;
create policy "admissions staff read enquiries" on public.admission_enquiries for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
drop policy if exists "admissions staff update enquiries" on public.admission_enquiries;
create policy "admissions staff update enquiries" on public.admission_enquiries for update to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')) with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));

drop policy if exists "public submit application" on public.admission_applications;
create policy "public submit application" on public.admission_applications for insert to anon, authenticated with check (status = 'received');
drop policy if exists "admissions staff read applications" on public.admission_applications;
create policy "admissions staff read applications" on public.admission_applications for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
drop policy if exists "admissions staff update applications" on public.admission_applications;
create policy "admissions staff update applications" on public.admission_applications for update to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')) with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));

drop policy if exists "authorised staff read students" on public.students;
create policy "authorised staff read students" on public.students for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','teacher','office','admissions'));
drop policy if exists "office staff manage students" on public.students;
create policy "office staff manage students" on public.students for all to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office')) with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));

drop policy if exists "authorised staff read audit" on public.audit_events;
create policy "authorised staff read audit" on public.audit_events for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal'));
drop policy if exists "authenticated staff append audit" on public.audit_events;
create policy "authenticated staff append audit" on public.audit_events for insert to authenticated with check (actor_user_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant insert on public.admission_enquiries, public.admission_applications to anon, authenticated;
grant select, update on public.admission_enquiries, public.admission_applications to authenticated;
grant select on public.staff_profiles to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert on public.audit_events to authenticated;

-- Do not add a public signup policy. Create staff accounts through the trusted
-- Supabase dashboard, then insert matching staff_profiles rows with approved roles.


-- Website CMS: public readers see published content only; authorised editors manage drafts.
create table if not exists public.website_cms_drafts (
  id text primary key check (id = 'main'),
  content jsonb not null default '[]'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create table if not exists public.website_cms_public (
  id text primary key check (id = 'main'),
  content jsonb not null default '[]'::jsonb,
  published_by uuid references auth.users(id),
  published_at timestamptz not null default now()
);
create or replace function public.cbs_touch_cms_draft()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists cbs_cms_draft_updated on public.website_cms_drafts;
create trigger cbs_cms_draft_updated before update on public.website_cms_drafts
for each row execute function public.cbs_touch_cms_draft();

alter table public.website_cms_drafts enable row level security;
alter table public.website_cms_public enable row level security;
drop policy if exists "website editors manage cms drafts" on public.website_cms_drafts;
create policy "website editors manage cms drafts" on public.website_cms_drafts for all to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
drop policy if exists "public read published website cms" on public.website_cms_public;
create policy "public read published website cms" on public.website_cms_public for select to anon, authenticated using (true);
drop policy if exists "website editors publish cms" on public.website_cms_public;
create policy "website editors publish cms" on public.website_cms_public for insert to authenticated
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
drop policy if exists "website editors update published cms" on public.website_cms_public;
create policy "website editors update published cms" on public.website_cms_public for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
grant select on public.website_cms_public to anon, authenticated;
grant select, insert, update, delete on public.website_cms_drafts to authenticated;
grant insert, update on public.website_cms_public to authenticated;
