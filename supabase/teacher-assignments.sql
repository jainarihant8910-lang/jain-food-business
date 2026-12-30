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
