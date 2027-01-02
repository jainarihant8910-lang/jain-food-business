-- CBS Public School consolidated Supabase setup.
-- Run this file once in the Supabase SQL Editor for a fresh project.
-- Existing migration files remain available for staged upgrades.
-- Create staff Auth users only after this script has completed.

-- =====================================================================
-- Migration: schema.sql
-- =====================================================================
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
  phone text not null check (phone ~ '^[0-9]{10}

create table if not exists public.admission_applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CBS-APP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  student_name text not null,
  date_of_birth date not null,
  class_requested text not null,
  parent_name text not null,
  phone text not null check (phone ~ '^[0-9]{10}$'),
  email text check (email is null or char_length(email) <= 160),
  address text not null,
  documents_ready jsonb not null default '[]'::jsonb,
  privacy_consent boolean not null default false,
  privacy_consent_at timestamptz,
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
drop policy if exists "authorised managers read active staff directory" on public.staff_profiles;
drop policy if exists "super admin manage staff profiles" on public.staff_profiles;
drop policy if exists "staff read own profile and managers read directory" on public.staff_profiles;
create policy "staff read own profile and managers read directory" on public.staff_profiles
for select to authenticated
using (user_id = (select auth.uid()) or (select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
create policy "super admin update staff profiles" on public.staff_profiles
for update to authenticated
using ((select public.cbs_staff_role()) = 'super_admin')
with check ((select public.cbs_staff_role()) = 'super_admin');

drop policy if exists "public submit enquiry" on public.admission_enquiries;
create policy "public submit enquiry" on public.admission_enquiries for insert to anon, authenticated with check (status = 'new' and privacy_consent = true);
drop policy if exists "admissions staff read enquiries" on public.admission_enquiries;
create policy "admissions staff read enquiries" on public.admission_enquiries for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
drop policy if exists "admissions staff update enquiries" on public.admission_enquiries;
create policy "admissions staff update enquiries" on public.admission_enquiries for update to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')) with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));

drop policy if exists "public submit application" on public.admission_applications;
create policy "public submit application" on public.admission_applications for insert to anon, authenticated with check (status = 'received' and privacy_consent = true);
drop policy if exists "admissions staff read applications" on public.admission_applications;
create policy "admissions staff read applications" on public.admission_applications for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));
drop policy if exists "admissions staff update applications" on public.admission_applications;
create policy "admissions staff update applications" on public.admission_applications for update to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')) with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office'));

drop policy if exists "authorised staff read students" on public.students;
create policy "authorised staff read students" on public.students for select to authenticated using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','teacher','office','admissions'));
drop policy if exists "office staff manage students" on public.students;
create policy "office staff insert students" on public.students for insert to authenticated with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office'));
create policy "office staff update students" on public.students for update to authenticated using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office')) with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office'));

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


-- Attendance: one official entry per student per date.
create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_user_id uuid not null references auth.users(id) on delete cascade,
  class_name text not null,
  subject text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (teacher_user_id,class_name,subject)
);
create table if not exists public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  attendance_date date not null,
  class_name text not null,
  status text not null check (status in ('present','absent','late','excused')),
  note text,
  marked_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id,attendance_date)
);
create index if not exists attendance_date_class_idx on public.attendance_entries(attendance_date,class_name);
alter table public.teacher_class_assignments enable row level security;
alter table public.attendance_entries enable row level security;
drop policy if exists "authorised staff read teacher assignments" on public.teacher_class_assignments;
create policy "authorised staff read teacher assignments" on public.teacher_class_assignments for select to authenticated
using (teacher_user_id=(select auth.uid()) or (select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office','timetable_admin_1'));
drop policy if exists "admins manage teacher assignments" on public.teacher_class_assignments;
create policy "admins create teacher assignments" on public.teacher_class_assignments for insert to authenticated
with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','timetable_admin_1'));
create policy "admins update teacher assignments" on public.teacher_class_assignments for update to authenticated
using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','timetable_admin_1'))
with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','timetable_admin_1'));
drop policy if exists "staff read authorised attendance" on public.attendance_entries;
create policy "staff read authorised attendance" on public.attendance_entries for select to authenticated
using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=(select auth.uid()) and a.class_name=attendance_entries.class_name and a.active=true));
drop policy if exists "staff mark authorised attendance" on public.attendance_entries;
create policy "staff insert authorised attendance" on public.attendance_entries for insert to authenticated
with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=(select auth.uid()) and a.class_name=attendance_entries.class_name and a.active=true));
create policy "staff update authorised attendance" on public.attendance_entries for update to authenticated
using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=(select auth.uid()) and a.class_name=attendance_entries.class_name and a.active=true))
with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=(select auth.uid()) and a.class_name=attendance_entries.class_name and a.active=true));
grant select on public.teacher_class_assignments to authenticated;
grant select, insert, update on public.attendance_entries to authenticated;

-- Fees and payments. Payment records are append-only for normal office users.
create table if not exists public.fee_accounts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  title text not null,
  amount numeric(12,2) not null check (amount>0),
  concession numeric(12,2) not null default 0 check (concession>=0 and concession<=amount),
  due_date date not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.fee_accounts(id),
  amount numeric(12,2) not null check (amount>0),
  paid_at timestamptz not null default now(),
  method text not null,
  reference text,
  received_by uuid not null references auth.users(id)
);
create index if not exists fee_accounts_student_idx on public.fee_accounts(student_id);
create index if not exists fee_payments_account_idx on public.fee_payments(account_id);
alter table public.fee_accounts enable row level security;
alter table public.fee_payments enable row level security;
drop policy if exists "office staff read fee accounts" on public.fee_accounts;
create policy "office staff read fee accounts" on public.fee_accounts for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));
drop policy if exists "office staff create fee accounts" on public.fee_accounts;
create policy "office staff create fee accounts" on public.fee_accounts for insert to authenticated with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') and created_by=auth.uid());
drop policy if exists "office staff read payments" on public.fee_payments;
create policy "office staff read payments" on public.fee_payments for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));
drop policy if exists "office staff record payments" on public.fee_payments;
create policy "office staff record payments" on public.fee_payments for insert to authenticated with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') and received_by=auth.uid());
grant select, insert on public.fee_accounts to authenticated;
grant select, insert on public.fee_payments to authenticated;

-- Timetable master: drafts are visible only to authorised timetable staff.
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  day text not null check (day in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  period integer not null check (period between 1 and 16),
  start_time time not null,
  end_time time not null check (end_time>start_time),
  class_name text not null,
  subject text not null,
  teacher_name text not null,
  teacher_user_id uuid references auth.users(id),
  room text,
  effective_from date,
  status text not null default 'draft' check (status in ('draft','published','cancelled')),
  version integer not null default 1,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists timetable_day_period_idx on public.timetable_entries(day,period);
create index if not exists timetable_teacher_idx on public.timetable_entries(teacher_user_id);
alter table public.timetable_entries enable row level security;
drop policy if exists "timetable staff read entries" on public.timetable_entries;
create policy "timetable staff read entries" on public.timetable_entries for select to authenticated
using (status='published' or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2') or (public.cbs_staff_role()='teacher' and teacher_user_id=auth.uid()));
drop policy if exists "timetable admins create entries" on public.timetable_entries;
create policy "timetable admins create entries" on public.timetable_entries for insert to authenticated
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2') and created_by=auth.uid());
drop policy if exists "timetable approvers update entries" on public.timetable_entries;
create policy "timetable approvers update entries" on public.timetable_entries for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant select, insert, update on public.timetable_entries to authenticated;


-- Examination marks with a controlled draft -> submitted -> approved -> published workflow.
create table if not exists public.exam_marks (
  id uuid primary key default gen_random_uuid(),
  exam_name text not null,
  student_id uuid not null references public.students(id),
  class_name text not null,
  subject text not null,
  marks numeric(7,2) not null check (marks>=0),
  max_marks numeric(7,2) not null check (max_marks>0 and marks<=max_marks),
  status text not null default 'draft' check (status in ('draft','submitted','approved','published')),
  entered_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique(exam_name,student_id,subject)
);
create index if not exists exam_marks_class_exam_idx on public.exam_marks(class_name,exam_name);
create index if not exists exam_marks_student_idx on public.exam_marks(student_id);
alter table public.exam_marks enable row level security;
drop policy if exists "staff read permitted exam marks" on public.exam_marks;
create policy "staff read permitted exam marks" on public.exam_marks for select to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') or (public.cbs_staff_role()='teacher' and entered_by=auth.uid()));
drop policy if exists "teachers insert assigned exam marks" on public.exam_marks;
create policy "teachers insert assigned exam marks" on public.exam_marks for insert to authenticated
with check (
  (public.cbs_staff_role() in ('super_admin','principal','vice_principal') or
   (public.cbs_staff_role()='teacher' and entered_by=auth.uid() and exists(
    select 1 from public.teacher_class_assignments a
    where a.teacher_user_id=auth.uid() and a.class_name=exam_marks.class_name
      and a.subject=exam_marks.subject and a.active=true
   )))
);
drop policy if exists "teachers submit own marks approvers review" on public.exam_marks;
create policy "teachers submit own marks approvers review" on public.exam_marks for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal') or (public.cbs_staff_role()='teacher' and entered_by=auth.uid()))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal') or (public.cbs_staff_role()='teacher' and entered_by=auth.uid() and status in ('draft','submitted')));
grant select, insert on public.exam_marks to authenticated;
grant update(status,reviewed_by,updated_at) on public.exam_marks to authenticated;


-- Staff leave requests: staff may request their own leave; senior leadership reviews it.
create table if not exists public.staff_leave_requests (
 id uuid primary key default gen_random_uuid(),
 staff_user_id uuid not null references auth.users(id),
 leave_type text not null,
 date_from date not null,
 date_to date not null check(date_to>=date_from),
 reason text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists staff_leave_dates_idx on public.staff_leave_requests(staff_user_id,date_from,date_to);
alter table public.staff_leave_requests enable row level security;
drop policy if exists "staff read own leave and leaders read all" on public.staff_leave_requests;
create policy "staff read own leave and leaders read all" on public.staff_leave_requests for select to authenticated
using(staff_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
drop policy if exists "staff submit own leave" on public.staff_leave_requests;
create policy "staff submit own leave" on public.staff_leave_requests for insert to authenticated
with check(staff_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));
drop policy if exists "leaders review leave" on public.staff_leave_requests;
create policy "leaders review leave" on public.staff_leave_requests for update to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','office'))
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
grant select,insert,update on public.staff_leave_requests to authenticated;

-- Approved substitutions are separate from the regular master timetable.
create table if not exists public.substitution_assignments (
 id uuid primary key default gen_random_uuid(),
 duty_date date not null,
 timetable_entry_id uuid not null references public.timetable_entries(id),
 absent_teacher_user_id uuid not null references auth.users(id),
 substitute_teacher_user_id uuid not null references auth.users(id),
 class_name text not null,
 subject text not null,
 period integer not null,
 start_time time not null,
 end_time time not null check(end_time>start_time),
 room text,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 reason text not null,
 created_by uuid not null references auth.users(id),
 approved_by uuid references auth.users(id),
 approved_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists substitution_date_teacher_idx on public.substitution_assignments(duty_date,substitute_teacher_user_id);
create index if not exists substitution_absent_teacher_idx on public.substitution_assignments(duty_date,absent_teacher_user_id);
alter table public.substitution_assignments enable row level security;
drop policy if exists "staff read own substitution and admins read all" on public.substitution_assignments;
create policy "staff read own substitution and admins read all" on public.substitution_assignments for select to authenticated
using(substitute_teacher_user_id=auth.uid() or absent_teacher_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
drop policy if exists "timetable staff create substitution" on public.substitution_assignments;
create policy "timetable staff create substitution" on public.substitution_assignments for insert to authenticated
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office') and created_by=auth.uid());
drop policy if exists "substitution approvers update" on public.substitution_assignments;
create policy "substitution approvers update" on public.substitution_assignments for update to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant select,insert,update on public.substitution_assignments to authenticated;


-- In-app notifications are private to each recipient.
create table if not exists public.staff_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 message text not null,
 category text not null check(category in ('substitution','leave','timetable','exam','admissions','system')),
 entity_type text,
 entity_id uuid,
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists staff_notifications_recipient_idx on public.staff_notifications(recipient_user_id,created_at desc);
alter table public.staff_notifications enable row level security;
drop policy if exists "staff read own notifications" on public.staff_notifications;
create policy "staff read own notifications" on public.staff_notifications for select to authenticated
using(recipient_user_id=auth.uid());
drop policy if exists "staff update own notifications" on public.staff_notifications;
create policy "staff update own notifications" on public.staff_notifications for update to authenticated
using(recipient_user_id=auth.uid()) with check(recipient_user_id=auth.uid());
grant select,update(read_at) on public.staff_notifications to authenticated;

drop policy if exists "authorised leaders create notifications" on public.staff_notifications;
create policy "authorised leaders create notifications" on public.staff_notifications for insert to authenticated
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','office'));
grant insert on public.staff_notifications to authenticated;


-- Transaction-safe fee payment recording. Lock the fee account while checking its balance.
create or replace function public.cbs_record_fee_payment(
 p_account_id uuid,
 p_amount numeric,
 p_method text,
 p_reference text default null
)
returns table(payment_id uuid,account_id uuid,amount numeric,paid_at timestamptz,method text,reference text,remaining numeric)
language plpgsql
security definer
set search_path=public
as $$
declare
 v_account public.fee_accounts%rowtype;
 v_paid numeric(12,2);
 v_due numeric(12,2);
 v_payment public.fee_payments%rowtype;
begin
 if auth.uid() is null or public.cbs_staff_role() not in ('super_admin','principal','vice_principal','office') then
  raise exception 'not_authorized' using errcode='42501';
 end if;
 if p_amount is null or p_amount<=0 or char_length(trim(coalesce(p_method,'')))=0 then
  raise exception 'invalid_payment' using errcode='22023';
 end if;
 select * into v_account from public.fee_accounts where id=p_account_id for update;
 if not found then raise exception 'fee_account_not_found' using errcode='P0002'; end if;
 select coalesce(sum(fp.amount),0) into v_paid from public.fee_payments fp where fp.account_id=p_account_id;
 v_due:=greatest(0,v_account.amount-v_account.concession-v_paid);
 if p_amount>v_due then raise exception 'payment_exceeds_balance' using errcode='22003'; end if;
 insert into public.fee_payments(account_id,amount,method,reference,received_by)
 values(p_account_id,p_amount,left(trim(p_method),30),nullif(left(trim(coalesce(p_reference,'')),80),''),auth.uid())
 returning * into v_payment;
 return query select v_payment.id,v_payment.account_id,v_payment.amount,v_payment.paid_at,v_payment.method,v_payment.reference,greatest(0,v_due-p_amount);
end;
$$;
revoke all on function public.cbs_record_fee_payment(uuid,numeric,text,text) from public,anon;
grant execute on function public.cbs_record_fee_payment(uuid,numeric,text,text) to authenticated;

drop policy if exists "timetable admins delete draft entries" on public.timetable_entries;
create policy "timetable admins delete draft entries" on public.timetable_entries for delete to authenticated
using(status='draft' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant delete on public.timetable_entries to authenticated;

-- Enforce timetable state transitions inside PostgreSQL, not only in the API.
create or replace function public.cbs_guard_timetable_transition()
returns trigger language plpgsql set search_path=public
as $$
declare v_role text:=public.cbs_staff_role();
begin
 if old.status='draft' and new.status='draft' then
  return new;
 elsif old.status='draft' and new.status='published' and v_role in ('super_admin','principal','vice_principal','timetable_admin_1') then
  return new;
 elsif old.status='published' and new.status='cancelled' and v_role in ('super_admin','principal','vice_principal','timetable_admin_1') then
  return new;
 end if;
 raise exception 'invalid_timetable_transition' using errcode='42501';
end;
$$;
drop trigger if exists cbs_timetable_transition_guard on public.timetable_entries;
create trigger cbs_timetable_transition_guard before update on public.timetable_entries
for each row execute function public.cbs_guard_timetable_transition();

drop policy if exists "timetable approvers update entries" on public.timetable_entries;
create policy "timetable approvers update entries" on public.timetable_entries for update to authenticated
using (
 (status='draft' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
 or (status='published' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'))
)
with check (
 (status='draft' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
 or (status in ('published','cancelled') and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'))
);
revoke update on public.timetable_entries from authenticated;
grant update(day,period,start_time,end_time,class_name,subject,teacher_name,teacher_user_id,room,effective_from,status,version) on public.timetable_entries to authenticated;

-- Teachers may read only students in their active assigned classes.
drop policy if exists "authorised staff read students" on public.students;
create policy "authorised staff read students" on public.students for select to authenticated
using (
 public.cbs_staff_role() in ('super_admin','principal','vice_principal','office','admissions')
 or (public.cbs_staff_role()='teacher' and exists(
  select 1 from public.teacher_class_assignments a
  where a.teacher_user_id=auth.uid() and a.class_name=students.class_name and a.active=true
 ))
);

-- =====================================================================
-- Migration: timetable-versions.sql
-- =====================================================================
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

-- =====================================================================
-- Migration: teacher-assignments.sql
-- =====================================================================
-- Teacher directory visibility and assignment-management support.
-- Apply after supabase/schema.sql. This does not create auth users; staff accounts
-- must first be provisioned through the school's approved Supabase Auth process.
drop policy if exists "authorised managers read active staff directory" on public.staff_profiles;
create policy "authorised managers read active staff directory"
on public.staff_profiles for select to authenticated
using (
  user_id=auth.uid()
  or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2')
);

drop policy if exists "authorised staff read teacher assignments" on public.teacher_class_assignments;
create policy "authorised staff read teacher assignments"
on public.teacher_class_assignments for select to authenticated
using (
  teacher_user_id=auth.uid()
  or public.cbs_staff_role() in ('super_admin','principal','vice_principal','office','timetable_admin_1','timetable_admin_2')
);

-- =====================================================================
-- Migration: diary-calendar.sql
-- =====================================================================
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

-- =====================================================================
-- Migration: school-calendar.sql
-- =====================================================================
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

-- =====================================================================
-- Migration: staff-directory.sql
-- =====================================================================
-- Staff directory access for authorised operational managers.
drop policy if exists "authorised managers read active staff directory" on public.staff_profiles;
drop policy if exists "staff read own profile" on public.staff_profiles;
drop policy if exists "staff read own profile and managers read directory" on public.staff_profiles;
create policy "staff read own profile and managers read directory"
on public.staff_profiles for select to authenticated
using (user_id=(select auth.uid()) or (select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
grant select on public.staff_profiles to authenticated;

-- =====================================================================
-- Migration: security-hardening.sql
-- =====================================================================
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
),
  email text check (email is null or char_length(email) <= 160),
  enquiry_type text not null default 'Admissions' check (char_length(enquiry_type) between 1 and 60),
  message text not null default '' check (char_length(message) <= 3000),
  privacy_consent boolean not null default false,
  privacy_consent_at timestamptz,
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


-- Attendance: one official entry per student per date.
create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_user_id uuid not null references auth.users(id) on delete cascade,
  class_name text not null,
  subject text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (teacher_user_id,class_name,subject)
);
create table if not exists public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  attendance_date date not null,
  class_name text not null,
  status text not null check (status in ('present','absent','late','excused')),
  note text,
  marked_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id,attendance_date)
);
create index if not exists attendance_date_class_idx on public.attendance_entries(attendance_date,class_name);
alter table public.teacher_class_assignments enable row level security;
alter table public.attendance_entries enable row level security;
drop policy if exists "authorised staff read teacher assignments" on public.teacher_class_assignments;
create policy "authorised staff read teacher assignments" on public.teacher_class_assignments for select to authenticated
using (teacher_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','office','timetable_admin_1'));
drop policy if exists "admins manage teacher assignments" on public.teacher_class_assignments;
create policy "admins manage teacher assignments" on public.teacher_class_assignments for all to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'));
drop policy if exists "staff read authorised attendance" on public.attendance_entries;
create policy "staff read authorised attendance" on public.attendance_entries for select to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=auth.uid() and a.class_name=attendance_entries.class_name and a.active=true));
drop policy if exists "staff mark authorised attendance" on public.attendance_entries;
create policy "staff mark authorised attendance" on public.attendance_entries for all to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=auth.uid() and a.class_name=attendance_entries.class_name and a.active=true))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') or exists(select 1 from public.teacher_class_assignments a where a.teacher_user_id=auth.uid() and a.class_name=attendance_entries.class_name and a.active=true));
grant select on public.teacher_class_assignments to authenticated;
grant select, insert, update on public.attendance_entries to authenticated;

-- Fees and payments. Payment records are append-only for normal office users.
create table if not exists public.fee_accounts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  title text not null,
  amount numeric(12,2) not null check (amount>0),
  concession numeric(12,2) not null default 0 check (concession>=0 and concession<=amount),
  due_date date not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.fee_accounts(id),
  amount numeric(12,2) not null check (amount>0),
  paid_at timestamptz not null default now(),
  method text not null,
  reference text,
  received_by uuid not null references auth.users(id)
);
create index if not exists fee_accounts_student_idx on public.fee_accounts(student_id);
create index if not exists fee_payments_account_idx on public.fee_payments(account_id);
alter table public.fee_accounts enable row level security;
alter table public.fee_payments enable row level security;
drop policy if exists "office staff read fee accounts" on public.fee_accounts;
create policy "office staff read fee accounts" on public.fee_accounts for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));
drop policy if exists "office staff create fee accounts" on public.fee_accounts;
create policy "office staff create fee accounts" on public.fee_accounts for insert to authenticated with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') and created_by=auth.uid());
drop policy if exists "office staff read payments" on public.fee_payments;
create policy "office staff read payments" on public.fee_payments for select to authenticated using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));
drop policy if exists "office staff record payments" on public.fee_payments;
create policy "office staff record payments" on public.fee_payments for insert to authenticated with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') and received_by=auth.uid());
grant select, insert on public.fee_accounts to authenticated;
grant select, insert on public.fee_payments to authenticated;

-- Timetable master: drafts are visible only to authorised timetable staff.
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  day text not null check (day in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  period integer not null check (period between 1 and 16),
  start_time time not null,
  end_time time not null check (end_time>start_time),
  class_name text not null,
  subject text not null,
  teacher_name text not null,
  teacher_user_id uuid references auth.users(id),
  room text,
  effective_from date,
  status text not null default 'draft' check (status in ('draft','published','cancelled')),
  version integer not null default 1,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists timetable_day_period_idx on public.timetable_entries(day,period);
create index if not exists timetable_teacher_idx on public.timetable_entries(teacher_user_id);
alter table public.timetable_entries enable row level security;
drop policy if exists "timetable staff read entries" on public.timetable_entries;
create policy "timetable staff read entries" on public.timetable_entries for select to authenticated
using (status='published' or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2') or (public.cbs_staff_role()='teacher' and teacher_user_id=auth.uid()));
drop policy if exists "timetable admins create entries" on public.timetable_entries;
create policy "timetable admins create entries" on public.timetable_entries for insert to authenticated
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2') and created_by=auth.uid());
drop policy if exists "timetable approvers update entries" on public.timetable_entries;
create policy "timetable approvers update entries" on public.timetable_entries for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant select, insert, update on public.timetable_entries to authenticated;


-- Examination marks with a controlled draft -> submitted -> approved -> published workflow.
create table if not exists public.exam_marks (
  id uuid primary key default gen_random_uuid(),
  exam_name text not null,
  student_id uuid not null references public.students(id),
  class_name text not null,
  subject text not null,
  marks numeric(7,2) not null check (marks>=0),
  max_marks numeric(7,2) not null check (max_marks>0 and marks<=max_marks),
  status text not null default 'draft' check (status in ('draft','submitted','approved','published')),
  entered_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique(exam_name,student_id,subject)
);
create index if not exists exam_marks_class_exam_idx on public.exam_marks(class_name,exam_name);
create index if not exists exam_marks_student_idx on public.exam_marks(student_id);
alter table public.exam_marks enable row level security;
drop policy if exists "staff read permitted exam marks" on public.exam_marks;
create policy "staff read permitted exam marks" on public.exam_marks for select to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal','office') or (public.cbs_staff_role()='teacher' and entered_by=auth.uid()));
drop policy if exists "teachers insert assigned exam marks" on public.exam_marks;
create policy "teachers insert assigned exam marks" on public.exam_marks for insert to authenticated
with check (
  (public.cbs_staff_role() in ('super_admin','principal','vice_principal') or
   (public.cbs_staff_role()='teacher' and entered_by=auth.uid() and exists(
    select 1 from public.teacher_class_assignments a
    where a.teacher_user_id=auth.uid() and a.class_name=exam_marks.class_name
      and a.subject=exam_marks.subject and a.active=true
   )))
);
drop policy if exists "teachers submit own marks approvers review" on public.exam_marks;
create policy "teachers submit own marks approvers review" on public.exam_marks for update to authenticated
using (public.cbs_staff_role() in ('super_admin','principal','vice_principal') or (public.cbs_staff_role()='teacher' and entered_by=auth.uid()))
with check (public.cbs_staff_role() in ('super_admin','principal','vice_principal') or (public.cbs_staff_role()='teacher' and entered_by=auth.uid() and status in ('draft','submitted')));
grant select, insert on public.exam_marks to authenticated;
grant update(status,reviewed_by,updated_at) on public.exam_marks to authenticated;


-- Staff leave requests: staff may request their own leave; senior leadership reviews it.
create table if not exists public.staff_leave_requests (
 id uuid primary key default gen_random_uuid(),
 staff_user_id uuid not null references auth.users(id),
 leave_type text not null,
 date_from date not null,
 date_to date not null check(date_to>=date_from),
 reason text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists staff_leave_dates_idx on public.staff_leave_requests(staff_user_id,date_from,date_to);
alter table public.staff_leave_requests enable row level security;
drop policy if exists "staff read own leave and leaders read all" on public.staff_leave_requests;
create policy "staff read own leave and leaders read all" on public.staff_leave_requests for select to authenticated
using(staff_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
drop policy if exists "staff submit own leave" on public.staff_leave_requests;
create policy "staff submit own leave" on public.staff_leave_requests for insert to authenticated
with check(staff_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','office'));
drop policy if exists "leaders review leave" on public.staff_leave_requests;
create policy "leaders review leave" on public.staff_leave_requests for update to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','office'))
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
grant select,insert,update on public.staff_leave_requests to authenticated;

-- Approved substitutions are separate from the regular master timetable.
create table if not exists public.substitution_assignments (
 id uuid primary key default gen_random_uuid(),
 duty_date date not null,
 timetable_entry_id uuid not null references public.timetable_entries(id),
 absent_teacher_user_id uuid not null references auth.users(id),
 substitute_teacher_user_id uuid not null references auth.users(id),
 class_name text not null,
 subject text not null,
 period integer not null,
 start_time time not null,
 end_time time not null check(end_time>start_time),
 room text,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 reason text not null,
 created_by uuid not null references auth.users(id),
 approved_by uuid references auth.users(id),
 approved_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists substitution_date_teacher_idx on public.substitution_assignments(duty_date,substitute_teacher_user_id);
create index if not exists substitution_absent_teacher_idx on public.substitution_assignments(duty_date,absent_teacher_user_id);
alter table public.substitution_assignments enable row level security;
drop policy if exists "staff read own substitution and admins read all" on public.substitution_assignments;
create policy "staff read own substitution and admins read all" on public.substitution_assignments for select to authenticated
using(substitute_teacher_user_id=auth.uid() or absent_teacher_user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
drop policy if exists "timetable staff create substitution" on public.substitution_assignments;
create policy "timetable staff create substitution" on public.substitution_assignments for insert to authenticated
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office') and created_by=auth.uid());
drop policy if exists "substitution approvers update" on public.substitution_assignments;
create policy "substitution approvers update" on public.substitution_assignments for update to authenticated
using(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant select,insert,update on public.substitution_assignments to authenticated;


-- In-app notifications are private to each recipient.
create table if not exists public.staff_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 message text not null,
 category text not null check(category in ('substitution','leave','timetable','exam','admissions','system')),
 entity_type text,
 entity_id uuid,
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists staff_notifications_recipient_idx on public.staff_notifications(recipient_user_id,created_at desc);
alter table public.staff_notifications enable row level security;
drop policy if exists "staff read own notifications" on public.staff_notifications;
create policy "staff read own notifications" on public.staff_notifications for select to authenticated
using(recipient_user_id=auth.uid());
drop policy if exists "staff update own notifications" on public.staff_notifications;
create policy "staff update own notifications" on public.staff_notifications for update to authenticated
using(recipient_user_id=auth.uid()) with check(recipient_user_id=auth.uid());
grant select,update(read_at) on public.staff_notifications to authenticated;

drop policy if exists "authorised leaders create notifications" on public.staff_notifications;
create policy "authorised leaders create notifications" on public.staff_notifications for insert to authenticated
with check(public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','office'));
grant insert on public.staff_notifications to authenticated;


-- Transaction-safe fee payment recording. Lock the fee account while checking its balance.
create or replace function public.cbs_record_fee_payment(
 p_account_id uuid,
 p_amount numeric,
 p_method text,
 p_reference text default null
)
returns table(payment_id uuid,account_id uuid,amount numeric,paid_at timestamptz,method text,reference text,remaining numeric)
language plpgsql
security definer
set search_path=public
as $$
declare
 v_account public.fee_accounts%rowtype;
 v_paid numeric(12,2);
 v_due numeric(12,2);
 v_payment public.fee_payments%rowtype;
begin
 if auth.uid() is null or public.cbs_staff_role() not in ('super_admin','principal','vice_principal','office') then
  raise exception 'not_authorized' using errcode='42501';
 end if;
 if p_amount is null or p_amount<=0 or char_length(trim(coalesce(p_method,'')))=0 then
  raise exception 'invalid_payment' using errcode='22023';
 end if;
 select * into v_account from public.fee_accounts where id=p_account_id for update;
 if not found then raise exception 'fee_account_not_found' using errcode='P0002'; end if;
 select coalesce(sum(fp.amount),0) into v_paid from public.fee_payments fp where fp.account_id=p_account_id;
 v_due:=greatest(0,v_account.amount-v_account.concession-v_paid);
 if p_amount>v_due then raise exception 'payment_exceeds_balance' using errcode='22003'; end if;
 insert into public.fee_payments(account_id,amount,method,reference,received_by)
 values(p_account_id,p_amount,left(trim(p_method),30),nullif(left(trim(coalesce(p_reference,'')),80),''),auth.uid())
 returning * into v_payment;
 return query select v_payment.id,v_payment.account_id,v_payment.amount,v_payment.paid_at,v_payment.method,v_payment.reference,greatest(0,v_due-p_amount);
end;
$$;
revoke all on function public.cbs_record_fee_payment(uuid,numeric,text,text) from public,anon;
grant execute on function public.cbs_record_fee_payment(uuid,numeric,text,text) to authenticated;

drop policy if exists "timetable admins delete draft entries" on public.timetable_entries;
create policy "timetable admins delete draft entries" on public.timetable_entries for delete to authenticated
using(status='draft' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'));
grant delete on public.timetable_entries to authenticated;

-- Enforce timetable state transitions inside PostgreSQL, not only in the API.
create or replace function public.cbs_guard_timetable_transition()
returns trigger language plpgsql set search_path=public
as $$
declare v_role text:=public.cbs_staff_role();
begin
 if old.status='draft' and new.status='draft' then
  return new;
 elsif old.status='draft' and new.status='published' and v_role in ('super_admin','principal','vice_principal','timetable_admin_1') then
  return new;
 elsif old.status='published' and new.status='cancelled' and v_role in ('super_admin','principal','vice_principal','timetable_admin_1') then
  return new;
 end if;
 raise exception 'invalid_timetable_transition' using errcode='42501';
end;
$$;
drop trigger if exists cbs_timetable_transition_guard on public.timetable_entries;
create trigger cbs_timetable_transition_guard before update on public.timetable_entries
for each row execute function public.cbs_guard_timetable_transition();

drop policy if exists "timetable approvers update entries" on public.timetable_entries;
create policy "timetable approvers update entries" on public.timetable_entries for update to authenticated
using (
 (status='draft' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
 or (status='published' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'))
)
with check (
 (status='draft' and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2'))
 or (status in ('published','cancelled') and public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1'))
);
revoke update on public.timetable_entries from authenticated;
grant update(day,period,start_time,end_time,class_name,subject,teacher_name,teacher_user_id,room,effective_from,status,version) on public.timetable_entries to authenticated;

-- Teachers may read only students in their active assigned classes.
drop policy if exists "authorised staff read students" on public.students;
create policy "authorised staff read students" on public.students for select to authenticated
using (
 public.cbs_staff_role() in ('super_admin','principal','vice_principal','office','admissions')
 or (public.cbs_staff_role()='teacher' and exists(
  select 1 from public.teacher_class_assignments a
  where a.teacher_user_id=auth.uid() and a.class_name=students.class_name and a.active=true
 ))
);

-- =====================================================================
-- Migration: timetable-versions.sql
-- =====================================================================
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

-- =====================================================================
-- Migration: teacher-assignments.sql
-- =====================================================================
-- Teacher directory visibility and assignment-management support.
-- Apply after supabase/schema.sql. This does not create auth users; staff accounts
-- must first be provisioned through the school's approved Supabase Auth process.
drop policy if exists "authorised managers read active staff directory" on public.staff_profiles;
create policy "authorised managers read active staff directory"
on public.staff_profiles for select to authenticated
using (
  user_id=auth.uid()
  or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2')
);

drop policy if exists "authorised staff read teacher assignments" on public.teacher_class_assignments;
create policy "authorised staff read teacher assignments"
on public.teacher_class_assignments for select to authenticated
using (
  teacher_user_id=auth.uid()
  or public.cbs_staff_role() in ('super_admin','principal','vice_principal','office','timetable_admin_1','timetable_admin_2')
);

-- =====================================================================
-- Migration: diary-calendar.sql
-- =====================================================================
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

-- =====================================================================
-- Migration: school-calendar.sql
-- =====================================================================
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

-- =====================================================================
-- Migration: staff-directory.sql
-- =====================================================================
-- Staff directory access for authorised operational managers.
drop policy if exists "authorised managers read active staff directory" on public.staff_profiles;
create policy "authorised managers read active staff directory"
on public.staff_profiles for select to authenticated
using (user_id=auth.uid() or public.cbs_staff_role() in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
grant select on public.staff_profiles to authenticated;

-- =====================================================================
-- Migration: security-hardening.sql
-- =====================================================================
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

-- Apply the same RLS performance optimisation used by the live project.
-- Evaluate auth context once per statement rather than once per row in RLS.
do $$
declare
  p record;
  v_roles text;
  v_using text;
  v_check text;
begin
  for p in
    select * from pg_policies
    where schemaname = 'public'
      and (coalesce(qual,'') like '%auth.uid()%'
        or coalesce(qual,'') like '%cbs_staff_role()%'
        or coalesce(with_check,'') like '%auth.uid()%'
        or coalesce(with_check,'') like '%cbs_staff_role()%')
  loop
    v_using := p.qual;
    v_check := p.with_check;
    if v_using is not null then
      v_using := replace(v_using, 'auth.uid()', '(select auth.uid())');
      v_using := replace(v_using, 'cbs_staff_role()', '(select public.cbs_staff_role())');
    end if;
    if v_check is not null then
      v_check := replace(v_check, 'auth.uid()', '(select auth.uid())');
      v_check := replace(v_check, 'cbs_staff_role()', '(select public.cbs_staff_role())');
    end if;
    select string_agg(case when role_name = 'public' then 'public' else quote_ident(role_name) end, ', ')
      into v_roles from unnest(p.roles) as role_name;
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    execute format('create policy %I on %I.%I as %s for %s to %s%s%s',
      p.policyname, p.schemaname, p.tablename, p.permissive, p.cmd, v_roles,
      case when v_using is null then '' else format(' using (%s)', v_using) end,
      case when v_check is null then '' else format(' with check (%s)', v_check) end);
  end loop;
end $$;

-- Performance indexes for public foreign-key columns.
create index if not exists idx_att_marked_by on public.attendance_entries (marked_by);
create index if not exists idx_audit_actor on public.audit_events (actor_user_id);
create index if not exists idx_diary_created_by on public.diary_entries (created_by);
create index if not exists idx_diary_published_by on public.diary_entries (published_by);
create index if not exists idx_exam_window_updated_by on public.exam_mark_windows (updated_by);
create index if not exists idx_exam_entered_by on public.exam_marks (entered_by);
create index if not exists idx_exam_reviewed_by on public.exam_marks (reviewed_by);
create index if not exists idx_fee_accounts_created_by on public.fee_accounts (created_by);
create index if not exists idx_fee_payments_received_by on public.fee_payments (received_by);
create index if not exists idx_events_created_by on public.school_events (created_by);
create index if not exists idx_events_published_by on public.school_events (published_by);
create index if not exists idx_staff_att_marked_by on public.staff_attendance_entries (marked_by);
create index if not exists idx_staff_leave_reviewed_by on public.staff_leave_requests (reviewed_by);
create index if not exists idx_sub_absent_teacher on public.substitution_assignments (absent_teacher_user_id);
create index if not exists idx_sub_approved_by on public.substitution_assignments (approved_by);
create index if not exists idx_sub_created_by on public.substitution_assignments (created_by);
create index if not exists idx_sub_timetable_entry on public.substitution_assignments (timetable_entry_id);
create index if not exists idx_sub_req_absent_teacher on public.substitution_requirements (absent_teacher_user_id);
create index if not exists idx_sub_req_attendance on public.substitution_requirements (attendance_entry_id);
create index if not exists idx_sub_req_timetable on public.substitution_requirements (timetable_entry_id);
create index if not exists idx_timetable_created_by on public.timetable_entries (created_by);
create index if not exists idx_timetable_versions_created_by on public.timetable_versions (created_by);
create index if not exists idx_cms_drafts_updated_by on public.website_cms_drafts (updated_by);
create index if not exists idx_cms_public_published_by on public.website_cms_public (published_by);
create index if not exists idx_cms_versions_published_by on public.website_cms_versions (published_by);

-- Preserve constraint-backed uniqueness while removing redundant standalone copies.
drop index if exists public.exam_marks_student_subject_exam_unique;
drop index if exists public.teacher_class_assignment_unique;
