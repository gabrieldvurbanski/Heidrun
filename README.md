# Heidrun — app de controle financeiro pessoal

> Na mitologia nórdica, Heidrun é a cabra cujo hidromel (vinho de mel) nunca acaba.
> O app cuida do seu "reservatório" para que ele também não seque antes do fim do mês.

App para registrar entradas e saídas, ver para onde o dinheiro vai e receber dicas de organização.
Roda no **celular (iOS/Android)** e na **web** a partir de um único código.

![Prévia do painel e da aba de dicas](docs/preview-dashboard.png)

> **Status:** Fase 1 concluída: login, lançamentos reais (criar, editar, apagar), extrato por mês, orçamento mensal e painel com dados do Supabase.
> O plano completo está em [`docs/plano.md`](docs/plano.md).

## Como rodar

Pré-requisitos: [Node.js](https://nodejs.org) 20+ e um projeto gratuito no [Supabase](https://supabase.com).

**1. Banco de dados (uma vez só).** No painel do Supabase, abra **SQL Editor** e rode, **nesta ordem**,
cada arquivo de `supabase/migrations/` (cole o conteúdo inteiro e clique em **Run**):

1. `20261130000000_fase1.sql`: contas, categorias, lançamentos e segurança
2. `20261130120000_perfil.sql`: perfil da pessoa (nome, aniversário, renda, objetivos)
3. `20261130180000_contas_fixas_parcelas.sql`: contas fixas (recorrentes) e compras parceladas
4. `20261201090000_cartoes_recebimentos.sql`: cartões de crédito (fatura) e recebimentos por dia útil
5. `20261201120000_investimentos.sql`: caixinhas e aplicações (guardar, resgatar, rendimento)
6. `20261201150000_agente_dicas.sql`: autorização e limite diário do assistente de IA

**2. Chaves.** Copie `.env.example` para `.env` e preencha com a URL do projeto e a chave
**publicável** (publishable/anon). Elas ficam no botão **Connect** do painel do Supabase.
O `.env` nunca vai para o GitHub. Nunca use a chave *secret*/*service_role* no app.

**3. Rodar:**

```bash
npm install
npx expo start -c
```

- **No celular:** abra o **Expo Go** (logado na mesma conta Expo do computador) e escaneie o QR code.
- **No navegador:** aperte `w` no terminal.

## Comandos úteis

| Comando | O que faz |
|---|---|
| `npx expo start` | Roda o app em modo de desenvolvimento |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm run lint` | Procura problemas no código |
| `npm test` | Roda os testes dos cálculos (datas, dinheiro, parcelas, painel e dicas) |
| `npm run export:web` | Gera a versão web final na pasta `dist/` |

## Estrutura de pastas

```
supabase/
  migrations/       # SQL do banco: tabelas, regras de segurança (RLS), dados iniciais
src/
  app/              # TELAS. Cada arquivo vira uma rota (Expo Router)
    (tabs)/         # barra de abas: Início, Investimentos, "+", Dicas e Configurações (ajustes.tsx)
    entrar.tsx      # login / criar conta (única tela acessível sem login)
    perfil.tsx      # "Vamos nos conhecer": perfil obrigatório no primeiro acesso
    novo-lancamento.tsx  # criar, editar e apagar lançamento
    transacoes.tsx  # extrato do mês (aberto pelos atalhos da tela inicial)
    relatorios.tsx  # relatórios: período, conta/cartão, entradas × saídas, para onde foi, CSV
    orcamento.tsx   # orçamento mensal, com sugestão de 80% da renda
    investimento.tsx         # detalhe de uma caixinha/aplicação: saldo, meta e histórico
    investimento-editar.tsx  # criar/editar caixinha ou aplicação
    movimentacao.tsx         # guardar, resgatar ou atualizar o valor (rendimento)
    heidi.tsx                # Heidi, a cabrinha das finanças (IA): autorização, análise do mês e chat
    contas-fixas.tsx  # gastos que o app lança sozinho todo mês
    recebimentos.tsx  # salário e entradas (dia fixo ou N-ésimo dia útil)
    cartoes.tsx       # cartões de crédito holográficos: próxima fatura e, no verso, limite e faturas
  components/       # peças reutilizáveis (barra de abas, estrutura de tela...)
    ui/             # peças básicas: AppText, Card, IconButton, SegmentedControl
  features/
    auth/           # sessão de login
    finance/        # acesso ao banco (api.ts) e cálculos puros (summaries.ts)
    profile/        # objetivos e orçamento sugerido
    insights/       # motor de dicas: 5 etapas, regras (orçamento, dívidas, patrimônio) com "por quê" e fonte
    dashboard/      # blocos da tela inicial
    ai/             # Heidi (IA): resumo enviado (testado), chamada da função, avatar, telas
    budget/         # Limites por categoria: progresso, sugestão pela média, alertas (testado)
    import/         # Importar extrato: leitura de OFX/CSV e prévia (categoria, repetidos) (testado)
    reports/        # Relatórios: períodos, entradas × saídas por mês, CSV (testado)
    heidi/          # Heidi animada: poses, entrada no chat, comemorações (meta batida, mês no azul)
    investments/    # caixinhas e aplicações: cálculos (saldo, meta, rendimento) + testes
    cards/          # cartão holográfico (inclina com o dedo, foil "Fragmentos", vira com um toque)
  lib/              # utilitários: supabase, datas, dinheiro, tipos do banco
  theme/            # cores e tema claro/escuro
```

## Dicas: de onde vêm

O motor (`src/features/insights/`) olha tudo o que a pessoa registra: gastos, entradas, contas fixas,
cartões, parcelas, caixinhas e investimentos. Ele descobre em qual de **5 etapas** ela está: mês no azul →
sem dívidas caras → reserva → objetivos → patrimônio crescendo. Cada dica mostra o **"Por quê?"** e a **fonte**.

- A pesquisa que fundamenta cada regra está em [`docs/pesquisa-dicas.md`](docs/pesquisa-dicas.md).
- Números de mercado (Selic, juros do cartão, IPCA) ficam em `src/features/insights/references.ts`, com data:
  **revise a cada 2 ou 3 meses**.
- O app faz educação financeira, não recomendação de investimento (Resolução CVM 19): nunca indica um
  produto ou instituição específicos.

## Heidi, a cabrinha das finanças (IA com Claude Haiku 5.5)

A Heidi (apelido de Heidrun) conversa e faz a análise do mês na aba Dicas (`src/app/heidi.tsx`).
Avatar: `assets/brand/heidi-avatar.png` (recorte da mascote). Como funciona:

- O app monta um **resumo só com números** (`src/features/ai/summary.ts`): sem nome, e-mail, aniversário,
  descrição dos gastos ou nome dos cartões. A tela de autorização mostra exatamente esse JSON.
- Quem fala com a IA é a função **`supabase/functions/dicas-ia`** (no servidor). Ela confere o login, a
  autorização da pessoa (`user_settings.ai_consent_at`) e o limite de **20 perguntas por dia**
  (`consume_ai_quota`), e só então chama a Anthropic. O "por quê" das regras do agente vem de `docs/pesquisa-dicas.md`.
- A chave fica **só** no cofre do Supabase (segredo `ANTHROPIC_API_KEY`). Nunca no app nem no GitHub.
- Publicar a função: Supabase → Edge Functions → Deploy a new function → Via editor → nome `dicas-ia` →
  colar `supabase/functions/dicas-ia/index.ts` → Deploy.
- Testes da função (precisa do Deno): `deno test --allow-env --node-modules-dir=none supabase/functions/dicas-ia/`


### A Heidi propõe, você confirma

No chat, a Heidi pode **propor** 4 ações: registrar um gasto ou entrada, criar uma caixinha, guardar numa caixinha e ajustar o orçamento.

- A função `dicas-ia` define as ações como ferramentas (tool use, `strict`) e **só devolve a proposta**: ela nunca grava nada.
- O app confere cada proposta contra os dados reais (`src/features/ai/actions.ts`, testado): a categoria, a conta, o cartão e a caixinha existem? O valor é maior que zero? A data é real e não está no futuro?
- A pessoa vê um cartão com exatamente o que será salvo e toca em **Confirmar**. Só então o app grava, com o login dela, pelos mesmos caminhos das telas normais (`run-action.ts`).
- O que a pessoa fez com cada proposta (confirmou, cancelou, o app recusou) vai no histórico da conversa, para a Heidi saber.
- Para isso, o resumo passa a levar os **nomes** das categorias, contas e cartões. A autorização tem versão (`AI_CONSENT_VERSION` no app e `CONSENT_VERSION` na função): quem autorizou antes da mudança vê a tela de autorização de novo, com "O que mudou".

### A Heidi animada

Quatro poses em PNG transparente (`assets/brand/heidi-parada|trote-1|trote-2|pulo.png`), trocadas por código como num desenho quadro a quadro (`src/features/heidi/`):

- **No chat:** ela entra trotando, para e dá um pulinho com a gota de mel. Tocar nela faz pular de novo. O avatar do topo pula a cada resposta.
- **Comemorações:** `celebrate('mensagem')` faz ela atravessar a parte de baixo da tela com um balão. Hoje dispara quando uma caixinha bate a meta e, uma vez por mês, quando o mês passado fechou no azul (entradas maiores que gastos).
- **"Reduzir movimento" ligado no aparelho:** ela não anda; só aparece parada e some.

## Design: "Âmbar Líquido" (liquid glass)

Escuro e quente, com vidro translúcido e luz âmbar. A tela inicial responde primeiro
"quanto ainda posso gastar?": o **reservatório** é um vidro com "mel" dentro, e o nível
do líquido é quanto do orçamento ainda resta no mês.

- **Cores e vidro:** tudo em `src/theme/palette.ts` (`palette` para cores, `glass` para o material).
- **Vidro:** use `<Glass>` (`src/components/ui/glass.tsx`). `tint="amber"` só para destaques.
  O desfoque real (`blur`) é caro: use só onde algo passa por trás (a barra de abas).
- **Sombra interna:** é a borda iluminada em cima + sombra embaixo, via `boxShadow` com `inset`.
- **Texto sobre âmbar** (líquido, card de dica): use creme (`#E6DABD`), não cinza. O cinza fica ilegível ali.
- **Fontes:** Geist na interface (`font-sans-*`), Sora só nos números de destaque (`variant="display"` e `"amount"`).
  Não use `font-bold` sozinho: no Android isso pode trocar a fonte pela do sistema.
- **Movimento:** um único momento por tela (o líquido sobe e ondula). Respeita "reduzir movimento" do sistema.
- **Cartões holográficos** (`src/features/cards/holo-card.tsx`): técnica inspirada no "Holographic Business Card"
  (21st.dev, aakashmehra), recriada em React Native. O cartão inclina até 16° seguindo o dedo, um brilho acompanha
  o toque e o foil "Fragmentos" (faixa colorida × textura de vidro estilhaçado `assets/brand/foil-fragmentos.png`,
  gerada para o app) acende só em volta do dedo. Um toque vira o cartão. Arrastar para os lados inclina;
  arrastar para cima/baixo rola a tela normalmente.
- **Dinheiro em centavos:** `R$ 12,50` é guardado como `1250`. Formate com `formatBRL()`.
- **Celular primeiro:** testado em 360 e 390px; em telas maiores, coluna central de até 520px.

## Stack

TypeScript · Expo SDK 58 (React Native 0.88) · Expo Router · NativeWind 4 (Tailwind 3) ·
expo-blur · react-native-svg · Reanimated · lucide-react-native · Geist + Sora ·
Supabase (Postgres + RLS + Auth) · TanStack Query · React Hook Form + Zod · Vitest.

## App Android (APK)

Passo a passo em [`docs/apk-android.md`](docs/apk-android.md): o APK é gerado na nuvem da Expo (EAS Build, perfil `preview`).
