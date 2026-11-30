/**
 * NÚMEROS DE MERCADO E FONTES usados nas dicas.
 *
 * Tudo que muda com o tempo (Selic, juros do cartão, inflação) fica AQUI, com a data.
 * Revise a cada 2 ou 3 meses. A pesquisa completa está em docs/pesquisa-dicas.md.
 */

export type Source = { label: string; url: string };

export const MARKET = {
  /** Taxa Selic (% ao ano). Copom de 04/11/2026, mantida por unanimidade. */
  selic: 13.75,
  selicAsOf: 'nov/2026',
  /** Rotativo e parcelado do cartão, taxa média total para pessoa física (% ao ano). */
  cardRevolving: 446.0,
  cardInstallment: 194.7,
  cardRatesAsOf: 'out/2026',
  /** IPCA acumulado em 12 meses (%). */
  ipca12m: 4.63,
  ipcaAsOf: 'out/2026',
  /** Poupança com Selic acima de 8,5%: 0,5% ao mês + TR = ~6,17% ao ano + TR. */
  savingsAccountYear: 6.17,
  savingsAccountSelicThreshold: 8.5,
  /** IR máximo da renda fixa (até 180 dias): usado para a conta conservadora. */
  maxFixedIncomeTax: 0.225,
} as const;

/** Parâmetros de planejamento (não mudam com o mercado). */
export const PLANNING = {
  /** Reserva: mínimo e ideal, em meses de gastos essenciais (renda estável). */
  reserveMinMonths: 3,
  reserveIdealMonths: 6,
  /** Teto prudente de renda comprometida com parcelas e faturas. Parâmetro de especialistas, não regra do BC. */
  debtCommitmentMax: 0.3,
  /** Taxa de poupança: abaixo disso, vale reforçar; a partir de "great", parabéns (50/30/20). */
  savingsRateLow: 0.1,
  savingsRateGreat: 0.2,
  /** Garantia do FGC por CPF por instituição (centavos). */
  fgcLimitCents: 25_000_000,
  /** Uso do limite do cartão a partir do qual vale atenção. */
  cardLimitWarning: 0.8,
} as const;

export const SOURCES = {
  bcbCaderno: {
    label: 'Banco Central · Caderno de Educação Financeira (2026)',
    url: 'https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf',
  },
  warren: {
    label: 'Warren e Tyagi · All Your Worth (2005), regra 50/30/20',
    url: 'https://www.ellevest.com/magazine/personal-finance/50-30-20-rule',
  },
  rotativo: {
    label: 'Agência Brasil · Mudanças no rotativo do cartão (nov/2026)',
    url: 'https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/entenda-mudancas-no-rotativo-do-cartao-de-credito',
  },
  endividamento: {
    label: 'Agência Brasil · CMN e BC: regras contra o endividamento (nov/2026)',
    url: 'https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/cmn-e-bc-anunciam-novas-regras-para-conter-endividamento-das-familias',
  },
  kellogg: {
    label: 'Kellogg School · Pagar as dívidas menores primeiro (2012)',
    url: 'https://www.kellogg.northwestern.edu/news/blog/2012/08/07/the-snowball-approach-to-debt/',
  },
  copom: {
    label: 'Agência Brasil · Copom mantém a Selic em 13,75% (nov/2026)',
    url: 'https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/bc-surpreende-e-mantem-juros-basicos-em-1375-ao-ano',
  },
  tesouroReserva: {
    label: 'B3 · Lançamento do Tesouro Reserva (mai/2026)',
    url: 'https://www.b3.com.br/pt_br/noticias/secretaria-do-tesouro-nacional-e-b3-lancam-tesouro-reserva-com-operacao-24h-nos-7-dias-da-semana-24x7-em-parceria-com-banco-do-brasil.htm',
  },
  ipca: {
    label: 'IBGE · IPCA de outubro de 2026',
    url: 'https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/48568-ipca-fica-em-0-14-em-outubro',
  },
  fgc: {
    label: 'FGC · Como funciona a garantia',
    url: 'https://fgc.org.br/documents/d/guest/material-para-corretoras_versao-dezembro2025',
  },
  cfpb: {
    label: 'CFPB · Reserva de emergência e segurança financeira (2022)',
    url: 'https://www.consumerfinance.gov/data-research/research-reports/emergency-savings-financial-security-insights-from-making-ends-meet-survey-and-consumer-credit-panel/',
  },
  cvm: {
    label: 'CVM · Resolução 19 (consultoria de investimentos)',
    url: 'https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/resolucoes/anexos/001/resol019consolid.pdf',
  },
} satisfies Record<string, Source>;

/** '13,75%' */
export function pct(value: number): string {
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}
