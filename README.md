# Finanças — app de controle financeiro pessoal

App para registrar entradas e saídas, ver para onde o dinheiro vai e receber dicas de organização.
Roda no **celular (iOS/Android)** e na **web** a partir de um único código.

![Prévia do painel — modo claro e escuro](docs/preview-dashboard.png)

> **Status:** Fase 0 concluída (setup + protótipo visual com dados de exemplo).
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

## Design: regras rápidas

- **Cores:** todas vêm de `src/theme/palette.ts`. Para mudar a paleta, altere só esse arquivo.
- **Amarelo é preenchimento, não texto.** Amarelo sobre branco é ilegível (contraste 1,6:1).
  Para texto "amarelado" em fundo claro, use `tone="primary"` (um dourado escuro legível).
- **Use sempre `<AppText>`** em vez de `<Text>`: ele aplica fonte, tamanho e cor do tema.
- **Fontes:** use `font-sans-bold`, `font-sans-semibold` etc. Não use `font-bold` sozinho,
  porque no Android isso pode trocar a fonte pela do sistema.
- **Dinheiro em centavos:** `R$ 12,50` é guardado como `1250`. Formate com `formatBRL()`.
- **Celular primeiro:** o layout é pensado para 360–430px. Em telas maiores, o conteúdo
  fica numa coluna central de até 520px.

## Stack

TypeScript · Expo SDK 58 (React Native 0.88) · Expo Router · NativeWind 4 (Tailwind 3) ·
react-native-svg · lucide-react-native · Plus Jakarta Sans. Próximas fases: Supabase,
TanStack Query, React Hook Form + Zod.
