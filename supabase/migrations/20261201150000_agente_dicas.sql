-- =====================================================================
-- Heidrun · Heidi, a cabrinha das finanças (agente de dicas com IA)
--
-- 1) Autorização: cada pessoa autoriza, no próprio app, o envio do RESUMO
--    dos seus números para a IA. Sem isso, a função do servidor recusa.
-- 2) Limite de perguntas por dia, por pessoa (protege o custo).
-- =====================================================================

alter table public.user_settings
  add column ai_consent_at timestamptz;

comment on column public.user_settings.ai_consent_at is
  'Quando a pessoa autorizou enviar o resumo dos seus números para a IA (vazio = não autorizou ou revogou).';

-- Quantas perguntas cada pessoa fez em cada dia (horário de Brasília).
create table public.ai_usage (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  count int not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

-- A pessoa pode VER o próprio uso. Ninguém escreve direto: só pela função abaixo.
create policy "uso da IA: ler o próprio" on public.ai_usage
  for select to authenticated using ((select auth.uid()) = user_id);

-- Conta mais uma pergunta de hoje, se ainda estiver dentro do limite.
-- Devolve quantas perguntas ainda restam hoje depois desta, ou -1 se o limite já foi atingido.
-- Uma operação só (insert ... on conflict), então dois pedidos ao mesmo tempo não passam juntos.
create function public.consume_ai_quota(p_limit int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  used int;
begin
  if uid is null then
    raise exception 'Faça login para conversar com a Heidi.';
  end if;
  if p_limit is null or p_limit < 1 then
    return -1;
  end if;

  insert into public.ai_usage as u (user_id, day, count)
  values (uid, today, 1)
  on conflict (user_id, day) do update
    set count = u.count + 1
    where u.count < p_limit
  returning u.count into used;

  if used is null then
    return -1; -- já estava no limite: nada foi contado
  end if;
  return p_limit - used;
end;
$$;

revoke all on function public.consume_ai_quota(int) from public, anon;
grant execute on function public.consume_ai_quota(int) to authenticated;
