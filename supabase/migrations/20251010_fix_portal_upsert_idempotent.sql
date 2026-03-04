-- 0) Extensão necessária (bcrypt/uuid/random)
create extension if not exists pgcrypto;

-- 3) Substitui a função de upsert por uma idempotente (NUNCA atualiza PIN)
drop function if exists public.staff_portal_upsert_access(uuid, text);

create or replace function public.staff_portal_upsert_access(
  p_staff_id uuid,
  p_pin text default null
)
returns table(token uuid, pin text)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid;
  v_token uuid;
  v_pin_out text;
begin
  -- 3.1) Autorização
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'not allowed';
  end if;

  -- 3.2) Staff pertence ao usuário?
  perform 1
  from public.staff s
  where s.id = p_staff_id
    and s.user_id = v_user_id;
  if not found then
    raise exception 'staff not found or does not belong to user';
  end if;

  -- 3.3) Já existe acesso? => nunca mexe no PIN; só retorna token
  select spa.token
    into v_token
  from public.staff_portal_access spa
  where spa.staff_id = p_staff_id
  limit 1;

  if v_token is not null then
    return query select v_token, null::text;
    return;
  end if;

  -- 3.4) Primeira vez: cria token + PIN aleatório (ignora p_pin sempre)
  v_token := gen_random_uuid();
  v_pin_out := lpad((floor(random() * 1000000))::text, 6, '0');

  insert into public.staff_portal_access (
    user_id, staff_id, token, portal_token, pin_hash, enabled, created_at, updated_at
  ) values (
    v_user_id, p_staff_id, v_token, v_token, crypt(v_pin_out, gen_salt('bf')), true, now(), now()
  )
  on conflict (staff_id) do nothing;

  -- 3.5) Em corrida rara: se outro processo criou, retorna token sem PIN
  if not found then
    select spa.token
      into v_token
    from public.staff_portal_access spa
    where spa.staff_id = p_staff_id
    limit 1;

    return query select v_token, null::text;
    return;
  end if;

  -- 3.6) Criado agora: retorna token + PIN (apenas 1ª vez)
  return query select v_token, v_pin_out;
end;
$$;

-- 4) Permissões
grant execute on function public.staff_portal_upsert_access(uuid, text) to public;

-- 5) Atualiza schema do PostgREST
notify pgrst, 'reload schema';
