-- =====================================================================
-- Heidrun · Fase 1: configurações, contas, categorias e lançamentos
-- Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
-- Rode uma única vez.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABELAS
-- Todo valor em dinheiro é guardado em CENTAVOS (bigint). R$ 12,50 = 1250.
-- `user_id` usa auth.uid() como padrão: o app não precisa enviá-lo.
-- ---------------------------------------------------------------------

-- Preferências de cada pessoa (por enquanto, só o orçamento mensal).
create table public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  monthly_budget_cents bigint check (monthly_budget_cents is null or monthly_budget_cents > 0),
  updated_at timestamptz not null default now()
);

-- Contas/carteiras: Nubank, dinheiro vivo, poupança...
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null default 'checking'
    check (kind in ('checking', 'cash', 'savings', 'credit', 'investment')),
  initial_balance_cents bigint not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id) -- permite a chave estrangeira composta em transactions
);

-- Categorias de gasto e de entrada.
-- `budget_group` alimenta a regra 50/30/20 das dicas (Fase 4).
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  type text not null check (type in ('expense', 'income')),
  budget_group text check (budget_group in ('essential', 'lifestyle', 'savings')),
  icon text not null default 'circle',
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, type, name),
  unique (id, user_id, type) -- permite a chave estrangeira composta em transactions
);

-- Cada entrada ou saída.
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000000),
  occurred_on date not null default current_date,
  description text check (description is null or char_length(description) <= 80),
  account_id uuid not null,
  category_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- O banco garante que conta e categoria são DA MESMA PESSOA do lançamento,
  -- e que a categoria é do mesmo tipo (gasto com categoria de gasto).
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete restrict,
  foreign key (category_id, user_id, type) references public.categories (id, user_id, type)
    on delete set null (category_id)
);

create index transactions_user_date_idx on public.transactions (user_id, occurred_on desc);

-- ---------------------------------------------------------------------
-- 2. updated_at automático
-- ---------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger transactions_set_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();
create trigger user_settings_set_updated_at before update on public.user_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 3. SEGURANÇA (Row Level Security)
-- Cada pessoa só enxerga e altera as PRÓPRIAS linhas.
-- Sem estas regras, qualquer usuário logado poderia ler os dados dos outros.
-- ---------------------------------------------------------------------
alter table public.user_settings enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

create policy "settings: ler as próprias" on public.user_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "settings: criar as próprias" on public.user_settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "settings: editar as próprias" on public.user_settings
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "contas: ler as próprias" on public.accounts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "contas: criar as próprias" on public.accounts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "contas: editar as próprias" on public.accounts
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "contas: apagar as próprias" on public.accounts
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "categorias: ler as próprias" on public.categories
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "categorias: criar as próprias" on public.categories
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "categorias: editar as próprias" on public.categories
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "categorias: apagar as próprias" on public.categories
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "lançamentos: ler os próprios" on public.transactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "lançamentos: criar os próprios" on public.transactions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "lançamentos: editar os próprios" on public.transactions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "lançamentos: apagar os próprios" on public.transactions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- 4. DADOS INICIAIS DE CADA PESSOA NOVA
-- Ao criar a conta, a pessoa já ganha 2 contas e categorias padrão.
-- `security definer` = roda com permissão do dono do banco (precisa disso
-- porque é disparado pelo cadastro, antes de existir uma sessão logada).
-- ---------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_settings (user_id) values (new.id);

  insert into public.accounts (user_id, name, kind) values
    (new.id, 'Conta corrente', 'checking'),
    (new.id, 'Carteira', 'cash');

  insert into public.categories (user_id, name, type, budget_group, icon, sort_order) values
    (new.id, 'Moradia',      'expense', 'essential', 'house',          1),
    (new.id, 'Mercado',      'expense', 'essential', 'shopping-cart',  2),
    (new.id, 'Transporte',   'expense', 'essential', 'car',            3),
    (new.id, 'Saúde',        'expense', 'essential', 'heart-pulse',    4),
    (new.id, 'Educação',     'expense', 'essential', 'graduation-cap', 5),
    (new.id, 'Restaurantes', 'expense', 'lifestyle', 'utensils',       6),
    (new.id, 'Lazer',        'expense', 'lifestyle', 'popcorn',        7),
    (new.id, 'Compras',      'expense', 'lifestyle', 'shopping-bag',   8),
    (new.id, 'Assinaturas',  'expense', 'lifestyle', 'repeat',         9),
    (new.id, 'Outros',       'expense', 'lifestyle', 'circle-ellipsis', 10),
    (new.id, 'Salário',      'income',  null,        'briefcase',      1),
    (new.id, 'Renda extra',  'income',  null,        'sparkles',       2),
    (new.id, 'Rendimentos',  'income',  null,        'trending-up',    3),
    (new.id, 'Outras entradas', 'income', null,      'plus',           4);

  return new;
end;
$$;

-- Ninguém além do gatilho deve conseguir chamar esta função.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
