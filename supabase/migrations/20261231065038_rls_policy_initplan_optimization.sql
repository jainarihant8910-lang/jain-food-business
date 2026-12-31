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
