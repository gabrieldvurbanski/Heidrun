# Plano técnico: app de controle financeiro pessoal

**Contexto:** projeto pessoal · **uso principal no celular** · web + mobile · dados na nuvem com login · dicas por regras agora, IA depois.

**Status:** ✅ Fase 0 concluída (setup + protótipo visual do painel com dados de exemplo).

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
| Gráficos | **react-native-svg** (rosca feita à mão) + **react-native-gifted-charts** na Fase 2 | A rosca de categorias é SVG puro (leve, sem dependência). A biblioteca de gráficos entra só quando precisarmos de barras e linhas. |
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
- **Sem integração bancária automática (Open Finance) por enquanto:** os lançamentos são manuais ou por importação de CSV/OFX numa fase futura. Integração direta exige agregadores pagos.

---

## 7. Direção de design (definida na Fase 0)

**Referências:** app de aposentadoria em verde e dourado (calma, muito respiro, números grandes, rosca com legenda, seletor em pílula, botões redondos) + app cripto em roxo escuro (cartão de saldo com brilho, atalhos em círculo, barra de abas flutuante).
**O que veio de cada uma:** a estrutura calma da 1ª; o cartão de destaque e a barra flutuante da 2ª.

**Paleta amarelo + branco** (fonte única: `src/theme/palette.ts`):

| Papel | Claro | Escuro |
|---|---|---|
| Fundo | `#FBF8F1` (branco quente) | `#14130F` |
| Cards | `#FFFFFF` | `#1E1C17` |
| Texto principal | `#1C1A15` | `#F7F3EA` |
| Texto secundário | `#6E685C` | `#A39D90` |
| Amarelo (preenchimento) | `#F5C33B` | `#F5C33B` |
| Amarelo claro (destaques) | `#FDF1CC` | `#3A3220` |
| "Amarelo" para texto | `#7A5B00` | `#F5C33B` |
| Entradas / saídas | `#2E7D4F` / `#B8432F` | `#5FC28A` / `#F07D6E` |

- **Amarelo nunca é texto sobre branco** (contraste 1,6:1). Ele é preenchimento com texto escuro por cima (10,6:1).
- **Gráficos:** 5 cores de categoria em ordem fixa, validadas para daltonismo e contraste nos dois modos.
- **Entradas/saídas** sempre com sinal (+/−) e ícone, não só cor.
- **Fonte:** Plus Jakarta Sans.
- **Celular primeiro:** testado em 360px e 390px; no computador vira coluna central de 520px.

## 8. Próximos passos

1. Você valida a direção visual (ou pede ajustes de cor/tom).
2. Criar o repositório no GitHub para guardar o código.
3. **Fase 1:** criar o projeto no Supabase (te passo o passo a passo), login, contas, categorias e lançamentos.
