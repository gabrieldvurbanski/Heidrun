-- =====================================================================
-- Heidrun · Cartões de crédito (fatura) e recebimentos por dia útil
-- Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
-- Rode uma única vez, DEPOIS dos arquivos anteriores.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. AJUDANTES DE DATA
-- ---------------------------------------------------------------------

-- Dia N de um mês, ou o último dia se o mês for mais curto (31 em fevereiro -> 28/29).
create function public.day_in_month(p_day int, p_month date)
returns date
language sql
immutable
set search_path = ''
as $$
  select least(
    (date_trunc('month', p_month)::date + (p_day - 1)),
    (date_trunc('month', p_month) + interval '1 month' - interval '1 day')::date
  )
$$;

-- N-ésimo dia útil do mês (segunda a sexta; feriados ainda não são considerados).
-- Se o mês tiver menos dias úteis que N, devolve o último dia útil.
create function public.nth_business_day(p_n int, p_month date)
returns date
language sql
immutable
set search_path = ''
as $$
  with days as (
    select d::date as day
    from generate_series(
      date_trunc('month', p_month),
      date_trunc('month', p_month) + interval '1 month' - interval '1 day',
      interval '1 day'
    ) as d
    where extract(isodow from d) < 6
  )
  select coalesce(
    (select day from days order by day offset p_n - 1 limit 1),
    (select max(day) from days)
  )
$$;

-- Quando o dinheiro de uma compra no cartão sai de fato: o vencimento da fatura em que ela entra.
-- Compra ANTES do dia de fechamento entra na fatura que fecha neste mês;
-- compra NO dia do fechamento ou depois entra na fatura seguinte.
-- O vencimento é o primeiro "dia de vencimento" depois do fechamento.
create function public.card_charge_date(p_purchase date, p_closing_day int, p_due_day int)
returns date
language sql
immutable
set search_path = ''
as $$
  with closing as (
    select case
      when p_purchase < public.day_in_month(p_closing_day, p_purchase)
        then public.day_in_month(p_closing_day, p_purchase)
      else public.day_in_month(p_closing_day, (date_trunc('month', p_purchase) + interval '1 month')::date)
    end as day
  )
  select case
    when public.day_in_month(p_due_day, closing.day) > closing.day
      then public.day_in_month(p_due_day, closing.day)
    else public.day_in_month(p_due_day, (date_trunc('month', closing.day) + interval '1 month')::date)
  end
  from closing
$$;

-- ---------------------------------------------------------------------
-- 1. CARTÕES DE CRÉDITO (até 7 ativos por pessoa)
-- ---------------------------------------------------------------------
create table public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  closing_day int not null check (closing_day between 1 and 31),
  due_day int not null check (due_day between 1 and 31),
  limit_cents bigint check (limit_cents is null or limit_cents > 0),
  -- De qual conta sai o pagamento da fatura.
  payment_account_id uuid not null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (payment_account_id, user_id) references public.accounts (id, user_id) on delete restrict
);

alter table public.credit_cards enable row level security;

create policy "cartões: ler os próprios" on public.credit_cards
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cartões: criar os próprios" on public.credit_cards
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cartões: editar os próprios" on public.credit_cards
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cartões: apagar os próprios" on public.credit_cards
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Limite de 7 cartões ativos.
create function public.enforce_card_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archived_at is null and (
    select count(*) from public.credit_cards
    where user_id = new.user_id and archived_at is null and id <> new.id
  ) >= 7 then
    raise exception 'Limite de 7 cartões atingido.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger credit_cards_limit before insert or update of archived_at on public.credit_cards
  for each row execute function public.enforce_card_limit();

-- ---------------------------------------------------------------------
-- 2. LANÇAMENTOS: cartão usado e data de cobrança (charged_on)
-- charged_on = quando o dinheiro sai. Sem cartão, é o próprio dia;
-- com cartão, é o vencimento da fatura. Orçamento e painel usam esta data.
-- ---------------------------------------------------------------------
alter table public.transactions
  add column credit_card_id uuid,
  add column charged_on date;

update public.transactions set charged_on = occurred_on;

alter table public.transactions
  alter column charged_on set not null,
  add constraint transactions_credit_card_fkey
    foreign key (credit_card_id, user_id) references public.credit_cards (id, user_id) on delete restrict,
  add constraint transactions_card_only_expense check (credit_card_id is null or type = 'expense');

create index transactions_user_charged_idx on public.transactions (user_id, charged_on desc);

-- Calcula charged_on sozinho a cada lançamento (o app não precisa saber a regra).
create function public.set_charged_on()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.credit_card_id is null then
    new.charged_on := new.occurred_on;
  else
    select public.card_charge_date(new.occurred_on, c.closing_day, c.due_day)
      into new.charged_on
      from public.credit_cards c
     where c.id = new.credit_card_id and c.user_id = new.user_id;
    new.charged_on := coalesce(new.charged_on, new.occurred_on);
  end if;
  return new;
end;
$$;

create trigger transactions_set_charged_on
  before insert or update of occurred_on, credit_card_id on public.transactions
  for each row execute function public.set_charged_on();

-- ---------------------------------------------------------------------
-- 3. CONTAS FIXAS E RECEBIMENTOS: cartão (ex.: assinatura) e "N-ésimo dia útil"
-- ---------------------------------------------------------------------
alter table public.recurring_rules
  alter column day_of_month drop not null,
  add column business_day int check (business_day between 1 and 23),
  add column credit_card_id uuid,
  -- ou dia fixo do mês, ou N-ésimo dia útil (exatamente um dos dois)
  add constraint recurring_rules_when_check check ((day_of_month is null) <> (business_day is null)),
  add constraint recurring_rules_card_only_expense check (credit_card_id is null or type = 'expense'),
  add constraint recurring_rules_credit_card_fkey
    foreign key (credit_card_id, user_id) references public.credit_cards (id, user_id) on delete set null (credit_card_id);

-- Nova versão: entende "dia útil" e repassa o cartão (a data de cobrança é calculada pelo gatilho).
create or replace function public.materialize_recurring(p_today date)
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
      r.id as rule_id, r.type, r.amount_cents, r.description, r.account_id, r.category_id, r.credit_card_id,
      case
        when r.business_day is not null then public.nth_business_day(r.business_day, months.month_start)
        else public.day_in_month(r.day_of_month, months.month_start)
      end as occurred_on,
      r.starts_on, r.ends_on, r.generated_through
    from public.recurring_rules r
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
  insert into public.transactions (type, amount_cents, description, account_id, category_id, credit_card_id, occurred_on, recurring_rule_id)
  select type, amount_cents, description, account_id, category_id, credit_card_id, occurred_on, rule_id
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
