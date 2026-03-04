create extension if not exists pgcrypto;

drop function if exists public.staff_portal_update_pin(uuid, text);

create or replace function public.staff_portal_update_pin(
  p_staff_id uuid,
  p_new_pin  text
)
returns table(success boolean)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid;
  v_existing_access_id uuid;
begin
  if p_new_pin is null or length(p_new_pin) != 6 or p_new_pin !~ '^\d{6}$' then
    raise exception 'PIN inválido. Deve conter exatamente 6 dígitos numéricos.';
  end if;

  select s.user_id into v_user_id
  from public.staff s
  where s.id = p_staff_id;
  if v_user_id is null then raise exception 'Funcionário não encontrado.'; end if;

  if v_user_id != auth.uid() then
    raise exception 'Acesso negado. Você não tem permissão para alterar a senha deste funcionário.';
  end if;

  select id into v_existing_access_id
  from public.staff_portal_access
  where staff_id = p_staff_id;
  if v_existing_access_id is null then
    raise exception 'Acesso ao portal não configurado para este funcionário. Gere o link do portal primeiro.';
  end if;

  update public.staff_portal_access
     set pin_hash  = crypt(p_new_pin, gen_salt('bf'::text)),
         updated_at = now()
   where staff_id = p_staff_id
     and user_id  = auth.uid();

  if not found then
    raise exception 'Falha ao atualizar senha. Verifique suas permissões.';
  end if;

  return query select true;
end;
$$;

grant execute on function public.staff_portal_update_pin(uuid, text) to authenticated;
revoke execute on function public.staff_portal_update_pin(uuid, text) from anon;
revoke execute on function public.staff_portal_update_pin(uuid, text) from public;

notify pgrst, 'reload schema';
