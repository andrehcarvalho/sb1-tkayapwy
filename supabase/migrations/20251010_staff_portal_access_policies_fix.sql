create extension if not exists pgcrypto;

-- Remove qualquer policy que cite "pin" (sem _hash)
do $$
declare rec record;
begin
  for rec in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename  = 'staff_portal_access'
      and (
        (qual is not null and qual::text ilike '%pin%')
        or (with_check is not null and with_check::text ilike '%pin%')
      )
  loop
    execute format('drop policy if exists %I on public.staff_portal_access;', rec.policyname);
  end loop;
end$$;

-- SELECT por dono
do $$
begin
  begin
    create policy staff_portal_access_select_by_owner
    on public.staff_portal_access
    for select
    using (auth.uid() = user_id);
  exception when duplicate_object then null; end;
end$$;

-- INSERT por dono
do $$
begin
  begin
    create policy staff_portal_access_insert_by_owner
    on public.staff_portal_access
    for insert
    with check (auth.uid() = user_id);
  exception when duplicate_object then null; end;
end$$;

-- UPDATE por dono
do $$
begin
  begin
    create policy staff_portal_access_update_by_owner
    on public.staff_portal_access
    for update
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);
  exception when duplicate_object then null; end;
end$$;

notify pgrst, 'reload schema';
