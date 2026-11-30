-- =====================================================================
-- Heidrun · Perfil da pessoa (tela "Vamos nos conhecer")
-- Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
-- Rode uma única vez, DEPOIS do arquivo da Fase 1.
-- =====================================================================

-- Os dados do perfil ficam na mesma tabela de configurações, que já tem
-- as regras de segurança (cada pessoa só lê e edita a própria linha).
alter table public.user_settings
  -- Como a pessoa quer ser chamada no app.
  add column display_name text
    check (display_name is null or char_length(display_name) between 1 and 40),
  -- Data de nascimento, para dar parabéns no dia.
  add column birth_date date
    check (birth_date is null or birth_date between date '1900-01-01' and current_date),
  -- Quanto recebe por mês, em centavos. Base do orçamento e das dicas.
  add column monthly_income_cents bigint
    check (monthly_income_cents is null or monthly_income_cents > 0),
  -- Objetivos escolhidos (pode ser mais de um).
  add column goals text[] not null default '{}'
    check (goals <@ array['control', 'save_monthly', 'emergency_fund', 'buy_something', 'get_out_of_debt', 'organize_home', 'start_investing']::text[]),
  -- Se o objetivo for comprar algo: o quê e quanto custa (opcional).
  add column purchase_goal_name text
    check (purchase_goal_name is null or char_length(purchase_goal_name) between 1 and 60),
  add column purchase_goal_cents bigint
    check (purchase_goal_cents is null or purchase_goal_cents > 0),
  -- Quando a pessoa terminou o perfil. Vazio = ainda precisa passar pela tela de boas-vindas.
  add column onboarded_at timestamptz;
