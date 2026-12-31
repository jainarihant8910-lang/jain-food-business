-- RLS policy consolidation and per-request auth evaluation.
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
drop policy if exists "authorised staff read students" on public.students;
create policy "authorised staff read students" on public.students for select to authenticated using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','teacher','office','admissions'));
drop policy if exists "office staff manage students" on public.students;
create policy "office staff insert students" on public.students for insert to authenticated with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office'));
create policy "office staff update students" on public.students for update to authenticated using ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office')) with check ((select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','office'));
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
