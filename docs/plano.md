# Plano técnico: Heidrun (app de controle financeiro pessoal)

**Contexto:** projeto pessoal · **uso principal no celular** · web + mobile · dados na nuvem com login · dicas por regras agora, IA depois.

**Novo rumo (dez/2026): Heidrun Simples, foco no Android.** O app precisa ser rápido e prático para quem não tem tempo de preencher tudo. Tela inicial com três respostas (quanto ainda posso gastar · contas a pagar · para onde foi), "Gastei" em 2 toques (valor no teclado do app + toque na categoria), barra só com Início · + · Contas. O avançado (caixinhas, limites, relatórios, importar, Heidi) fica em Configurações > Mais ferramentas. No "posso gastar", compra no cartão conta no DIA DA COMPRA; a fatura aparece em Contas a pagar.
- ✅ Etapa 1: tela inicial simples, Gastei em 2 toques, aba Contas, Mais ferramentas.
- Etapa 2: configuração curta (renda, cartão, contas fixas) + botão "Paguei" nas contas.
- Etapa 3 (opcional): lembrete no celular antes de vencer (Android).

**Status:** ✅ Fase 0 (setup + visual) · ✅ Fase 1 (login, lançamentos, extrato, orçamento) · ✅ Pronto para APK Android (eas.json + passo a passo em docs/apk-android.md; build Android conferido localmente) · ✅ Feriados nacionais no "N-ésimo dia útil" (app e banco iguais, conferidos de 2024 a 2031) · ✅ Importar extrato (OFX e CSV, de conta ou cartão: prévia com categoria sugerida, repetidos e pagamento de fatura de fora; reimportar não duplica) · ✅ Fase 5 (polimento: tela de abertura no app instalado, seções entrando em cascata, carregamento em esqueleto, avisos ao salvar com Desfazer; ícone e Heidi animada já existiam) · ✅ Fase 3 (limite de gasto por categoria: barra de progresso, alertas em 80% e no estouro, aviso ao registrar; metas = caixinhas) · ✅ Fase 2 (relatórios: entradas × saídas por mês, para onde foi, maiores gastos, filtros por período e conta/cartão, exportação CSV) · ✅ Perfil · ✅ Contas fixas e parcelas · ✅ Fase 4 (dicas por regras, com base no perfil) · ✅ Cartões de crédito (fatura) e recebimentos · ✅ Investimentos (caixinhas e aplicações; guardar não conta no orçamento) · ✅ Dicas ligadas a tudo, com 5 etapas, "por quê" e fontes (docs/pesquisa-dicas.md) · ✅ Heidi, a cabrinha das finanças (IA com Claude Haiku 5.5): chat e análise do mês, só com números resumidos, com autorização e limite diário. · ✅ Heidi propõe ações (registrar gasto/entrada, criar caixinha, guardar, ajustar orçamento) e você confirma · ✅ Heidi animada: entra trotando no chat e atravessa a tela nas comemorações (meta de caixinha batida, mês fechado no azul).

---

## 1. Stack recomendada

| Camada | Tecnologia | Por quê |
|---|---|---|
| Linguagem | **TypeScript** | É JavaScript com tipos. Pega erros como "somei texto com número" antes de rodar, o que importa muito em app de dinheiro. |
| App (web + iOS + Android) | **Expo (React Native) + Expo Router** | **Uma base de código só** gera o app de celular e o site. Para um projeto pessoal, manter dois apps separados não compensa. |
| Estilo/UI | **NativeWind 4** (Tailwind 3 para React Native) | Os estilos funcionam igual na web e no celular. Facilita aplicar as suas referências de design com tokens de cor, espaçamento e raio. |
| Backend + banco + login | **Supabase** (PostgreSQL) | Entrega banco, autenticação e API prontos, então não precisamos escrever um servidor do zero. O plano gratuito atende bem ao uso pessoal. |
| Segurança dos dados | **Row Level Security (RLS)** do Postgres | É uma regra no próprio banco: "cada usuário só lê e escreve as próprias linhas". Mesmo que o app tenha um bug, o banco não vaza dados. |
| Busca e cache de dados | **TanStack Query** | Cuida de carregamento, cache e atualização automática. Evita muito código repetido. |
| Formulários + validação | **React Hook Form + Zod** | O Zod valida no mesmo lugar o que entra (valor > 0, data válida, categoria existe). |
| Gráficos | **react-native-svg** (rosca feita à mão) e barras feitas com Views | Sem biblioteca de gráficos: tudo leve e no visual do app. As barras de entradas × saídas usam azul e laranja (par testado para daltonismo), não verde e vermelho. |
| Datas | **date-fns** (locale pt-BR) | É leve e formata datas como "29 de nov." sem dor de cabeça. |
| Testes | **Jest** | Usado principalmente no **motor de dicas** e nos cálculos, que é onde um erro custa caro. |
| IA (fase futura) | **Claude API** via **Supabase Edge Function** | A chave da API fica no servidor, nunca no app. |

### Regra de ouro para dinheiro
Valores serão guardados **em centavos, como número inteiro** (`R$ 12,50` → `1250`). Somar decimais no computador gera erros como `0.1 + 0.2 = 0.30000000000000004`. Com centavos inteiros, a conta sempre fecha.

---

## 2. Arquitetura (visão simples)

```
┌──────────────────────────┐        ┌───────────────────────────┐
│  App Expo (TypeScript)   │        │        Supabase           │
│  ├─ Web (navegador)      │  HTTPS │  ├─ Auth (login)          │
│  ├─ Android              │ ─────► │  ├─ PostgreSQL + RLS      │
│  └─ iOS                  │        │  └─ Edge Functions (IA)   │
│                          │        └─────────────┬─────────────┘
│  Motor de dicas (regras) │                      │ (fase 6)
│  roda no próprio app     │                      ▼
└──────────────────────────┘               Claude API
```

O **motor de dicas por regras** é TypeScript puro, sem depender de tela nem de banco. Isso facilita testar e, depois, enviar o mesmo resumo para a IA.

---

## 3. Modelo de dados (primeira versão)

| Tabela | O que guarda | Campos principais |
|---|---|---|
| `accounts` | Contas/carteiras (Nubank, dinheiro, poupança) | nome, tipo, saldo_inicial_centavos |
| `categories` | Categorias (Alimentação, Transporte…) | nome, ícone, cor, tipo (entrada/saída), **grupo** (essencial / estilo de vida / poupança) |
| `transactions` | Cada entrada ou saída | tipo, valor_centavos, data, conta, categoria, descrição, recorrente? |
| `budgets` | Limite mensal por categoria | categoria, mês, limite_centavos |
| `goals` | Metas (reserva de emergência, viagem) | nome, valor_alvo, valor_atual, prazo |
| `assets` | Patrimônio (investimentos, bens) | nome, tipo, valor_atual_centavos |

Todas as tabelas têm `user_id` com RLS ativado. O campo **grupo** das categorias alimenta a regra 50/30/20.

---

## 4. Fases de execução

| Fase | Entrega | Resultado visível |
|---|---|---|
| **0. Setup** | Projeto Expo + TS, Supabase, lint/prettier, estrutura de pastas, tokens de design provisórios | O app abre "vazio" na web e no celular |
| **1. MVP** | Login, contas, categorias padrão, cadastro/edição/exclusão de transações, dashboard do mês (saldo, entradas × saídas) | Já dá para usar no dia a dia |
| **2. Relatórios** | Gastos por categoria (rosca), evolução mensal (barras), filtros por período/conta, exportação CSV | "Onde eu mais gasto?" respondido |
| **3. Orçamentos e metas** | Limites por categoria com barra de progresso, alertas de estouro, metas | Controle ativo, não só registro |
| **4. Motor de dicas (regras)** | Ver lista abaixo | Recomendações práticas |
| **5. Polimento visual** | Animações suaves, microinterações, ícone e tela de abertura | Acabamento final |
| **6. IA** | Edge Function que envia à Claude **resumos agregados** (não as transações cruas) e devolve um plano em linguagem natural | Dicas personalizadas |

### Regras iniciais do motor de dicas (fase 4)
1. **50/30/20:** compara o gasto com essenciais, estilo de vida e poupança contra a renda.
2. **Reserva de emergência:** meta de 6× os gastos essenciais mensais, mostrando quanto falta.
3. **Categoria fora da curva:** "Delivery subiu 40% em relação à sua média dos últimos 3 meses".
4. **Assinaturas e recorrentes:** soma o que se repete todo mês e quanto isso dá por ano.
5. **Taxa de poupança:** quanto sobrou do que entrou, com a tendência mês a mês.
6. **Orçamento em risco:** "No ritmo atual, Mercado estoura em 8 dias".

---

## 5. Estrutura de pastas (prévia)

```
app/                  # telas (Expo Router: cada arquivo vira uma rota)
  (auth)/login.tsx
  (tabs)/index.tsx    # dashboard
  (tabs)/transacoes.tsx
  (tabs)/relatorios.tsx
  (tabs)/dicas.tsx
src/
  components/         # botões, cards, gráficos reutilizáveis
  features/           # lógica por domínio (transactions, budgets...)
  insights/           # motor de dicas (TS puro + testes)
  lib/                # supabase client, formatação de moeda, datas
  theme/              # tokens de design (cores, fontes, espaçamentos)
supabase/
  migrations/         # SQL das tabelas e políticas RLS (versionado)
```

---

## 6. Pontos de atenção (honestos)

- **Web via Expo:** funciona bem para um app como este, mas é menos refinado que um site feito em Next.js (SEO, por exemplo). Para uso pessoal, isso não pesa.
- **iPhone:** publicar na App Store exige a conta Apple Developer (**US$ 99/ano**). Alternativas: usar a versão web instalada como app (PWA) no iPhone, ou um build de desenvolvimento. No Android dá para instalar o APK de graça.
- **Supabase gratuito:** projetos inativos por cerca de 1 semana são pausados e é preciso reativar no painel. Com uso frequente, não acontece.
- **Dicas ≠ consultoria:** as recomendações serão de organização financeira geral, não indicação de investimento específico. Se um dia o app virar produto público, isso precisa de revisão (CVM/LGPD).
- **Sem integração bancária automática (Open Finance) por enquanto:** os lançamentos são manuais ou importados de um extrato OFX/CSV (tela Importar). Integração direta exige agregadores pagos.

---

## 7. Direção de design: "Âmbar Líquido" (revisada em 30/11/2026)

**Pedido:** visual "liquid glass", próximo da referência cripto roxa (vidro, sombra interna, brilho, cara moderna e tecnológica), mantendo amarelo + branco e o foco no celular.
**Processo:** playbooks da skill Impeccable (modo *Operate*: a tela é uma ferramenta de uso diário; o estilo entra por tipografia, paleta, densidade e um único efeito marcante).

**Respostas que guiaram o desenho:**
- Uso: registrar gasto na hora, revisar à noite e planejar com calma. Revisar à noite com pouca luz justifica o tema escuro.
- Prioridade ao abrir o app: **quanto gastei e quanto ainda posso gastar**.
- Evitar: cara de cassino/cripto (sem neon), app pesado ou lento, cara de banco tradicional.

**Efeito marcante:** o reservatório. Um card de vidro com um líquido âmbar cujo nível é a parte do orçamento que ainda resta. Ele mostra quanto ainda pode gastar, quanto dá por dia até o fim do mês, quanto já gastou e qual é o orçamento. Quando o orçamento estoura, o reservatório esvazia e o excesso aparece em vermelho.

**Paleta** (`src/theme/palette.ts`):

| Papel | Cor |
|---|---|
| Fundo | `#0B0A08` → `#15130F` + cúpula de luz âmbar |
| Vidro | branco a 5,5% + borda a 10% + sombra interna |
| Texto principal / secundário | `#F7F3EA` / `#A39D90` |
| Texto sobre âmbar | `#E6DABD` (creme, contraste 5,7:1 medido no líquido) |
| Amarelo (luz, botão principal) | `#F5C33B` |
| Entradas / saídas | `#5FC28A` / `#F07D6E` (sempre com sinal + ícone) |

- **Fontes:** Geist (interface) + Sora (números de destaque).
- **Desempenho:** desfoque real só na barra de abas. Os cards usam vidro translúcido sem desfoque, que no celular custa quase nada.
- **Movimento:** um único momento, o líquido subindo e ondulando, com animação na thread de interface. Respeita "reduzir movimento".
- **Tema claro:** removido por enquanto (o vidro e a luz dependem do fundo escuro). Pode voltar adicionando outra paleta.

## 8. Próximos passos

1. Você valida a direção visual (ou pede ajustes de cor/tom).
2. Criar o repositório no GitHub para guardar o código.
3. **Fase 1:** criar o projeto no Supabase (te passo o passo a passo), login, contas, categorias e lançamentos.
