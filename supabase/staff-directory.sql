-- Staff directory access for authorised operational managers.
drop policy if exists "authorised managers read active staff directory" on public.staff_profiles;
drop policy if exists "staff read own profile" on public.staff_profiles;
drop policy if exists "staff read own profile and managers read directory" on public.staff_profiles;
create policy "staff read own profile and managers read directory"
on public.staff_profiles for select to authenticated
using (user_id=(select auth.uid()) or (select public.cbs_staff_role()) in ('super_admin','principal','vice_principal','timetable_admin_1','timetable_admin_2','office'));
grant select on public.staff_profiles to authenticated;
