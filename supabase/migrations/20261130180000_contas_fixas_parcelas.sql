-- =====================================================================
-- Heidrun · Contas fixas (recorrentes) e compras parceladas
-- Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
-- Rode uma única vez, DEPOIS dos arquivos da Fase 1 e do perfil.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. CONTAS FIXAS: "todo mês, no dia X, lançar Y"
-- ---------------------------------------------------------------------
create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000000),
  description text not null check (char_length(description) between 1 and 80),
  account_id uuid not null,
  category_id uuid,
  -- Dia do mês em que vence/cai. Dia 31 em fevereiro vira o último dia do mês.
  day_of_month int not null check (day_of_month between 1 and 31),
  starts_on date not null,
  -- Vazio = repete para sempre. Preenchido = "parei de repetir".
  ends_on date,
  -- Até que data já foi lançado. Evita lançar duas vezes e evita
  -- recriar um mês que a pessoa apagou de propósito.
  generated_through date,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  unique (id, user_id),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  foreign key (category_id, user_id, type) references public.categories (id, user_id, type)
    on delete set null (category_id)
);

alter table public.recurring_rules enable row level security;

create policy "fixas: ler as próprias" on public.recurring_rules
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "fixas: criar as próprias" on public.recurring_rules
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "fixas: editar as próprias" on public.recurring_rules
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "fixas: apagar as próprias" on public.recurring_rules
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- 2. LANÇAMENTOS: de qual conta fixa vieram e de qual parcelamento fazem parte
-- ---------------------------------------------------------------------
alter table public.transactions
  add column recurring_rule_id uuid,
  add column installment_group_id uuid,
  add column installment_number int,
  add column installment_count int,
  add constraint transactions_recurring_rule_fkey
    foreign key (recurring_rule_id, user_id) references public.recurring_rules (id, user_id)
    on delete set null (recurring_rule_id),
  -- Ou é parcela (os 3 campos preenchidos e coerentes) ou não é (os 3 vazios).
  add constraint transactions_installment_check check (
    (installment_group_id is null and installment_number is null and installment_count is null)
    or (installment_group_id is not null and installment_count between 2 and 72
        and installment_number between 1 and installment_count)
  ),
  -- A mesma conta fixa não lança duas vezes no mesmo dia.
  add constraint transactions_recurring_once_per_day unique (recurring_rule_id, occurred_on);

create index transactions_installment_group_idx on public.transactions (installment_group_id)
  where installment_group_id is not null;

-- ---------------------------------------------------------------------
-- 3. LANÇAR AS CONTAS FIXAS QUE JÁ VENCERAM
-- O app chama esta função ao abrir. Ela lança o que venceu desde a última vez,
-- só para a pessoa logada (security invoker = respeita as regras de segurança).
-- `p_today` é o "hoje" do celular (fuso horário da pessoa).
-- ---------------------------------------------------------------------
create function public.materialize_recurring(p_today date)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inserted int;
  safe_today date := least(p_today, current_date + 1); -- não lança o futuro
begin
  with due as (
    select
      r.id as rule_id, r.type, r.amount_cents, r.description, r.account_id, r.category_id,
      -- dia do vencimento naquele mês (dia 31 em mês curto = último dia)
      least(
        (month_start + (r.day_of_month - 1))::date,
        (month_start + interval '1 month' - interval '1 day')::date
      ) as occurred_on,
      r.starts_on, r.ends_on, r.generated_through
    from public.recurring_rules r
    -- um item por mês, do início da conta fixa até hoje (convertido para data simples)
    cross join lateral (
      select gs::date as month_start
      from generate_series(
        date_trunc('month', r.starts_on),
        date_trunc('month', safe_today::timestamp),
        interval '1 month'
      ) as gs
    ) as months
    where r.user_id = (select auth.uid())
  )
  insert into public.transactions (type, amount_cents, description, account_id, category_id, occurred_on, recurring_rule_id)
  select type, amount_cents, description, account_id, category_id, occurred_on, rule_id
  from due
  where occurred_on >= starts_on
    and occurred_on <= safe_today
    and (ends_on is null or occurred_on <= ends_on)
    and (generated_through is null or occurred_on > generated_through)
  on conflict (recurring_rule_id, occurred_on) do nothing;

  get diagnostics inserted = row_count;

  update public.recurring_rules
     set generated_through = safe_today
   where user_id = (select auth.uid())
     and (generated_through is null or generated_through < safe_today);

  return inserted;
end;
$$;

revoke execute on function public.materialize_recurring(date) from public, anon;
grant execute on function public.materialize_recurring(date) to authenticated;
