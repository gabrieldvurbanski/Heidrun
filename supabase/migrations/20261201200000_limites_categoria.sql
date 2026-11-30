-- =====================================================================
-- Heidrun · Fase 3: limite de gasto por categoria
--
-- Cada categoria de GASTO pode ter um limite mensal (ex.: Mercado: R$ 800 por mês).
-- Vazio = sem limite. As regras de segurança das categorias já valem: cada pessoa
-- só vê e edita as próprias.
-- =====================================================================

alter table public.categories
  add column monthly_limit_cents bigint
    check (monthly_limit_cents is null or (monthly_limit_cents > 0 and monthly_limit_cents <= 100000000000));

-- Limite só faz sentido em categoria de gasto.
alter table public.categories
  add constraint categories_limit_only_expense check (monthly_limit_cents is null or type = 'expense');

comment on column public.categories.monthly_limit_cents is
  'Limite de gasto por mês nesta categoria, em centavos (vazio = sem limite).';
