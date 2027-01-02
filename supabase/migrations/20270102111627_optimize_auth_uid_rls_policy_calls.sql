-- Wrap auth.uid() in scalar subqueries so Postgres evaluates it once per statement.
do $$
declare
  p record;
  next_using text;
  next_check text;
begin
  for p in
    select schemaname, tablename, policyname, cmd, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        (coalesce(qual, '') ilike '%auth.uid()%' and coalesce(qual, '') not ilike '%( SELECT auth.uid() AS uid)%')
        or
        (coalesce(with_check, '') ilike '%auth.uid()%' and coalesce(with_check, '') not ilike '%( SELECT auth.uid() AS uid)%')
      )
  loop
    next_using := case when p.qual is null then null else replace(p.qual, 'auth.uid()', '(select auth.uid())') end;
    next_check := case when p.with_check is null then null else replace(p.with_check, 'auth.uid()', '(select auth.uid())') end;

    if p.cmd = 'INSERT' then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, next_check);
    elsif p.cmd = 'UPDATE' then
      execute format('alter policy %I on %I.%I using (%s) with check (%s)', p.policyname, p.schemaname, p.tablename, next_using, next_check);
    elsif p.cmd in ('SELECT', 'DELETE') then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, next_using);
    elsif p.cmd = 'ALL' then
      if next_using is not null and next_check is not null then
        execute format('alter policy %I on %I.%I using (%s) with check (%s)', p.policyname, p.schemaname, p.tablename, next_using, next_check);
      elsif next_using is not null then
        execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, next_using);
      elsif next_check is not null then
        execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, next_check);
      end if;
    end if;
  end loop;
end
$$;
