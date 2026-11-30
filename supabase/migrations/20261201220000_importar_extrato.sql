-- =====================================================================
-- Heidrun · Importar extrato do banco (OFX / CSV)
--
-- external_id = "impressão digital" de cada lançamento importado (o código que o banco
-- manda no OFX, ou um código calculado a partir da data, valor e descrição no CSV).
-- Com a regra de "único por pessoa", importar o mesmo extrato duas vezes não duplica nada.
-- Lançamentos digitados à mão ficam com external_id vazio (e vazios não conflitam entre si).
-- =====================================================================

alter table public.transactions
  add column external_id text check (external_id is null or char_length(external_id) between 1 and 200);

alter table public.transactions
  add constraint transactions_external_id_unique unique (user_id, external_id);

comment on column public.transactions.external_id is
  'Identificador do lançamento no extrato importado (vazio = digitado no app). Evita importar duas vezes.';
