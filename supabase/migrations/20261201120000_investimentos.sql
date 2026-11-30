-- =====================================================================
-- Heidrun · Investimentos: caixinhas (dinheiro guardado por objetivo)
-- e aplicações (poupança, CDB, Tesouro, ações...).
--
-- O saldo de cada uma é SEMPRE a soma das movimentações:
--   opening  = saldo inicial (+), o que já tinha lá ao cadastrar
--   deposit  = guardei   (+)
--   withdraw = resgatei  (−)
--   adjust   = rendeu ou desvalorizou (+ ou −), quando a pessoa atualiza o valor
--
-- Guardar dinheiro NÃO é gasto: nada aqui entra no orçamento do mês.
-- =====================================================================

create table public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('caixinha', 'poupanca', 'cdb', 'tesouro', 'fundos', 'acoes', 'cripto', 'outro')),
  -- Objetivo opcional: quanto quer juntar e até quando.
  target_cents bigint check (target_cents is null or target_cents > 0),
  target_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (target_date is null or target_cents is not null)
);

create table public.investment_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  investment_id uuid not null,
  type text not null check (type in ('opening', 'deposit', 'withdraw', 'adjust')),
  -- Saldo inicial, guardar e resgatar: sempre positivo (o tipo diz o sinal). Ajuste: + rendeu, − desvalorizou.
  amount_cents bigint not null check (amount_cents <> 0 and abs(amount_cents) <= 99999999999),
  occurred_on date not null default current_date,
  note text check (note is null or char_length(note) <= 80),
  created_at timestamptz not null default now(),
  check (type = 'adjust' or amount_cents > 0),
  -- Só dá para movimentar as próprias caixinhas/aplicações.
  foreign key (investment_id, user_id) references public.investments (id, user_id) on delete cascade
);

create index investment_movements_user_idx on public.investment_movements (user_id, occurred_on desc);
create index investment_movements_investment_idx on public.investment_movements (investment_id);

alter table public.investments enable row level security;
alter table public.investment_movements enable row level security;

create policy "investimentos: ler os próprios" on public.investments
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "investimentos: criar os próprios" on public.investments
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "investimentos: editar os próprios" on public.investments
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "investimentos: apagar os próprios" on public.investments
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "movimentações: ler as próprias" on public.investment_movements
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "movimentações: criar as próprias" on public.investment_movements
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "movimentações: apagar as próprias" on public.investment_movements
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Resgate não pode deixar o saldo negativo (protege também contra dois toques seguidos).
create function public.enforce_investment_balance()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  balance bigint;
begin
  -- Trava a caixinha enquanto confere o saldo: dois resgates ao mesmo tempo não passam juntos.
  perform 1 from public.investments where id = new.investment_id for update;

  select coalesce(sum(case when type = 'withdraw' then -amount_cents else amount_cents end), 0)
    into balance
    from public.investment_movements
   where investment_id = new.investment_id;

  if new.type = 'withdraw' and new.amount_cents > balance then
    raise exception 'Resgate maior que o saldo.';
  end if;
  if new.type = 'adjust' and balance + new.amount_cents < 0 then
    raise exception 'O valor atual não pode ficar negativo.';
  end if;
  return new;
end;
$$;

create trigger investment_movements_balance
  before insert on public.investment_movements
  for each row execute function public.enforce_investment_balance();

-- Apagar uma movimentação também não pode deixar o saldo negativo
-- (ex.: guardou 100, resgatou 100 e tenta apagar o "guardou").
create function public.enforce_investment_balance_on_delete()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  balance bigint;
begin
  -- Se a própria caixinha está sendo apagada (cascata), não há o que conferir.
  perform 1 from public.investments where id = old.investment_id for update;
  if not found then
    return old;
  end if;

  select coalesce(sum(case when type = 'withdraw' then -amount_cents else amount_cents end), 0)
    into balance
    from public.investment_movements
   where investment_id = old.investment_id
     and id <> old.id;

  if balance < 0 then
    raise exception 'Apagar isso deixaria o saldo negativo.';
  end if;
  return old;
end;
$$;

create trigger investment_movements_balance_on_delete
  before delete on public.investment_movements
  for each row execute function public.enforce_investment_balance_on_delete();
