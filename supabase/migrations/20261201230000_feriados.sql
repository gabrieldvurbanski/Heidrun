-- =====================================================================
-- Heidrun · Feriados nacionais no "N-ésimo dia útil"
--
-- Dia útil = segunda a sexta, sem os feriados nacionais do calendário bancário:
--   fixos: 1/1, 21/4, 1/5, 7/9, 12/10, 2/11, 15/11, 20/11 (desde 2024) e 25/12;
--   móveis: Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi (contados a partir da Páscoa).
-- Feriados estaduais e municipais não entram. Igual ao app (src/lib/holidays.ts).
-- =====================================================================

-- Domingo de Páscoa (algoritmo de Meeus/Butcher). Em SQL, "/" entre inteiros já é divisão inteira.
create function public.easter_sunday(p_year int)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  a int := p_year % 19;
  b int := p_year / 100;
  c int := p_year % 100;
  d int; e int; f int; g int; h int; i int; k int; l int; m int;
begin
  d := b / 4;
  e := b % 4;
  f := (b + 8) / 25;
  g := (b - f + 1) / 3;
  h := (19 * a + b - d - g + 15) % 30;
  i := c / 4;
  k := c % 4;
  l := (32 + 2 * e + 2 * i - h - k) % 7;
  m := (a + 11 * h + 22 * l) / 451;
  return make_date(p_year, (h + l - 7 * m + 114) / 31, ((h + l - 7 * m + 114) % 31) + 1);
end;
$$;

create function public.is_br_holiday(p_day date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select to_char(p_day, 'MM-DD') in ('01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25')
      or (to_char(p_day, 'MM-DD') = '11-20' and extract(year from p_day) >= 2024)
      -- Carnaval (-48 e -47), Sexta-feira Santa (-2) e Corpus Christi (+60), em dias a partir da Páscoa
      or (p_day - public.easter_sunday(extract(year from p_day)::int)) in (-48, -47, -2, 60)
$$;

-- Mesma assinatura de antes: quem usa (os recebimentos e contas por dia útil) passa a pular feriados.
create or replace function public.nth_business_day(p_n int, p_month date)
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
      and not public.is_br_holiday(d::date)
  )
  select coalesce(
    (select day from days order by day offset p_n - 1 limit 1),
    (select max(day) from days)
  )
$$;

-- Lança as contas fixas e recebimentos que já venceram. Nova trava: no máximo UM lançamento por
-- regra por mês. Assim, no mês da troca (ex.: 5º dia útil que passou de 06/11 para 09/11 por causa
-- de Finados), o que já foi lançado na data antiga não ganha uma cópia na data nova.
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
    and not exists (
      select 1 from public.transactions t
      where t.recurring_rule_id = due.rule_id
        and date_trunc('month', t.occurred_on) = date_trunc('month', due.occurred_on)
    )
  on conflict (recurring_rule_id, occurred_on) do nothing;

  get diagnostics inserted = row_count;

  update public.recurring_rules
     set generated_through = safe_today
   where user_id = (select auth.uid())
     and (generated_through is null or generated_through < safe_today);

  return inserted;
end;
$$;
