# Heidrun — app de controle financeiro pessoal

> Na mitologia nórdica, Heidrun é a cabra cujo hidromel (vinho de mel) nunca acaba.
> O app cuida do seu "reservatório" para que ele também não seque antes do fim do mês.

App para registrar entradas e saídas, ver para onde o dinheiro vai e receber dicas de organização.
Roda no **celular (iOS/Android)** e na **web** a partir de um único código.

![Prévia do painel e da aba de dicas](docs/preview-dashboard.png)

> **Status:** Fase 0 concluída (setup + protótipo visual "liquid glass" com dados de exemplo).
> O plano completo está em [`docs/plano.md`](docs/plano.md).

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install        # instala as dependências (só na primeira vez)
npx expo start     # inicia o servidor de desenvolvimento
```

Depois:
- **No celular:** instale o app **Expo Go** e escaneie o QR code que aparece no terminal.
- **No navegador:** aperte `w` no terminal.

## Comandos úteis

| Comando | O que faz |
|---|---|
| `npx expo start` | Roda o app em modo de desenvolvimento |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm run lint` | Procura problemas no código |
| `npm run export:web` | Gera a versão web final na pasta `dist/` |

## Estrutura de pastas

```
src/
  app/              # TELAS. Cada arquivo vira uma rota (Expo Router)
    (tabs)/         # telas com a barra de abas: início, extrato, relatórios, dicas
    novo-lancamento.tsx
  components/       # peças reutilizáveis (barra de abas, estrutura de tela...)
    ui/             # peças básicas: AppText, Card, IconButton, SegmentedControl
  features/         # blocos de cada área do app (ex.: dashboard/)
  data/mock.ts      # dados de exemplo (saem na Fase 1)
  lib/              # funções utilitárias (formatar dinheiro, juntar classes)
  theme/            # cores e tema claro/escuro
```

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
- **Movimento:** um único momento (o líquido sobe e ondula). Respeita "reduzir movimento" do sistema.
- **Dinheiro em centavos:** `R$ 12,50` é guardado como `1250`. Formate com `formatBRL()`.
- **Celular primeiro:** testado em 360 e 390px; em telas maiores, coluna central de até 520px.

## Stack

TypeScript · Expo SDK 58 (React Native 0.88) · Expo Router · NativeWind 4 (Tailwind 3) ·
expo-blur · react-native-svg · Reanimated · lucide-react-native · Geist + Sora. Próximas fases: Supabase,
TanStack Query, React Hook Form + Zod.
