import {
  Bitcoin,
  ChartLine,
  Coins,
  Landmark,
  Layers,
  PiggyBank,
  ScrollText,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

import type { InvestmentKind } from '@/lib/database.types';

type KindInfo = { label: string; icon: LucideIcon; hint: string };

/** Tipos de caixinha/aplicação, na ordem em que aparecem no formulário. */
export const INVESTMENT_KINDS: Record<InvestmentKind, KindInfo> = {
  caixinha: { label: 'Caixinha', icon: PiggyBank, hint: 'Dinheiro guardado para um objetivo' },
  poupanca: { label: 'Poupança', icon: Coins, hint: 'Conta poupança do banco' },
  cdb: { label: 'CDB / LCI / LCA', icon: ScrollText, hint: 'Renda fixa de banco' },
  tesouro: { label: 'Tesouro Direto', icon: Landmark, hint: 'Títulos do governo' },
  fundos: { label: 'Fundos', icon: Layers, hint: 'Fundos de investimento' },
  acoes: { label: 'Ações / FIIs', icon: ChartLine, hint: 'Bolsa de valores' },
  cripto: { label: 'Cripto', icon: Bitcoin, hint: 'Criptomoedas' },
  outro: { label: 'Outro', icon: Wallet, hint: 'Qualquer outro lugar' },
};

export const KIND_ORDER = Object.keys(INVESTMENT_KINDS) as InvestmentKind[];
