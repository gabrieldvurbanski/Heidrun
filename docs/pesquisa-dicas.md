# Pesquisa: fundamentos das dicas do Heidrun

> Estudo feito em 30/11/2026 para dar **base e sentido** às dicas: cada dica do app nasce de um
> conceito abaixo, usa os dados da própria pessoa e cita de onde veio a regra.
> Números de mercado (Selic, juros do cartão, inflação) **mudam**: ficam centralizados em
> `src/features/insights/references.ts`, sempre com a data e a fonte, e devem ser revisados
> a cada poucos meses.

## 1. A ideia central: uma ordem de prioridades

As fontes concordam numa sequência. Pular etapas costuma sair caro (ex.: investir em ações
enquanto paga 446% ao ano no rotativo do cartão). O app identifica **em qual etapa a pessoa está**
e prioriza as dicas daquela etapa:

| Etapa | Objetivo | Por que vem nesta ordem |
|---|---|---|
| 1. Fechar o mês no azul | Gastar menos do que ganha | O Banco Central recomenda orçamento **superavitário** (receitas > despesas) como base de tudo; sem sobra não existe poupança. |
| 2. Sair das dívidas caras | Zerar rotativo, cheque especial, parcelas que sufocam | Nenhum investimento comum rende perto do custo dessas dívidas (rotativo ~446% a.a.; cheque especial até 8% a.m. ≈ 152% a.a.). Quitar é o "investimento" de maior retorno garantido. |
| 3. Montar a reserva de emergência | 3 a 6 meses de gastos essenciais (mais para renda instável) | O BC recomenda reserva para imprevistos reais (carro, saúde, eletrodomésticos), em aplicação de **alta liquidez e baixo risco**. Pesquisas do CFPB (EUA) mostram que a reserva é um dos fatores mais ligados ao bem-estar financeiro. |
| 4. Realizar objetivos | Caixinhas com meta e prazo | Com a base protegida, o dinheiro vai para metas com prazo (viagem, compra, entrada de imóvel). |
| 5. Fazer o patrimônio crescer | Investir no longo prazo, com diversificação | Só aqui faz sentido aceitar risco (ações, FIIs, cripto). Antes disso, uma emergência obriga a vender na hora errada. |

## 2. Conceitos, números e fontes

### 2.1 Orçamento superavitário e "pague-se primeiro"
- **O que diz:** o orçamento deve ser superavitário. O BC sugere separar a reserva **logo que o salário cai**, com transferência automática.
- **No app:** compara a renda (recebimentos cadastrados, ou a do perfil) com a média de gastos dos últimos 3 meses. Se no mês já entrou salário e nada foi guardado, a dica sugere guardar primeiro.
- **Fonte:** Banco Central, *Caderno de Educação Financeira – Gestão de Finanças Pessoais* (versão 2026), módulos 1 e 2. [bcb.gov.br](https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf)

### 2.2 Regra 50/30/20 e taxa de poupança
- **O que diz:** da renda líquida, ~50% para necessidades, ~30% para desejos e **~20% para poupança e quitação de dívidas**. É um ponto de partida, não uma lei: renda baixa ou alta pede outras proporções.
- **No app:** as categorias já têm grupo (essencial, estilo de vida). A **taxa de poupança** é o que foi guardado de fato (depósitos − resgates nas caixinhas/aplicações) dividido pela renda. Abaixo de 10% gera uma dica; acima de 20% é parabenizado.
- **Fonte:** Elizabeth Warren e Amelia Warren Tyagi, *All Your Worth* (2005).

### 2.3 Reserva de emergência
- **Quanto:** as referências de mercado usam **gastos essenciais** (não a renda) × **3 a 6 meses**. Para renda instável (autônomo, comissão), **6 a 12 meses**. Servidor público costuma precisar de menos.
- **Onde:** alta liquidez e baixo risco (BC). Opções públicas e de baixo custo:
  - **Tesouro Reserva** (lançado em 11/05/2026): rende 100% da Selic, aplicação a partir de R$ 1, resgate a qualquer hora (inclusive fim de semana), sem marcação a mercado. Custódia B3 de 0,20% a.a. com isenção até R$ 10 mil (somada ao Tesouro Selic).
  - **Tesouro Selic:** resgate em D+0/D+1.
  - **CDB com liquidez diária** em banco coberto pelo FGC.
- **"Imprevistos" que não são imprevistos:** o BC alerta que IPVA, IPTU, IR e material escolar são **despesas sazonais** esquecidas, e não emergências. O app lembra disso em novembro e dezembro.
- **No app:** a reserva é a caixinha com "reserva" ou "emergência" no nome. Sem ela, o app soma poupança e caixinhas sem prazo, e avisa que é uma estimativa. Calcula quantos meses de essenciais estão cobertos.
- **Fontes:** BC, *Caderno de Educação Financeira* (módulos 1 e 5); [B3/Tesouro: lançamento do Tesouro Reserva](https://www.b3.com.br/pt_br/noticias/secretaria-do-tesouro-nacional-e-b3-lancam-tesouro-reserva-com-operacao-24h-nos-7-dias-da-semana-24x7-em-parceria-com-banco-do-brasil.htm); [Agência Brasil, 11/05/2026](https://agenciabrasil.ebc.com.br/economia/noticia/2026-05/tesouro-nacional-lanca-titulo-com-aplicacao-partir-de-r-1); [CFPB: Emergency Savings and Financial Security (2022)](https://www.consumerfinance.gov/data-research/research-reports/emergency-savings-financial-security-insights-from-making-ends-meet-survey-and-consumer-credit-panel/).

### 2.4 Cartão de crédito: rotativo, mínimo e parcelamento da fatura
- **Custo:** rotativo médio de **446,0% a.a.** (out/2026) e parcelado de **194,7% a.a.** (dados do BC divulgados em 27/11/2026).
- **Teto:** desde 03/01/2024, juros e encargos do rotativo e do parcelamento da fatura **não podem passar de 100% da dívida original** (Lei 14.690/2023, Res. CMN 5.112). Isso limita o total, mas **não** a taxa, que segue altíssima.
- **Rotativo só por 1 mês:** depois disso o saldo precisa ser pago ou parcelado (Res. CMN 4.549/2017).
- **Regra nova (anunciada em 25/11/2026, vale a partir de jul/2027):** quem deixar de pagar a fatura inteira em 3 ou mais meses num período de 6 terá o **limite reduzido gradualmente**. A restrição acaba após 6 faturas pagas integralmente em sequência.
- **No app:** compara a **próxima fatura** com o que sobra da renda depois das contas fixas. Se não couber, a dica alerta **antes** do vencimento: pagar o mínimo leva ao rotativo; se não der para pagar tudo, comparar alternativas mais baratas e cortar gastos no cartão. Também mostra o uso do limite (acima de 80% é atenção).
- **Fontes:** [Agência Brasil, rotativo](https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/entenda-mudancas-no-rotativo-do-cartao-de-credito); [Agência Brasil, novas regras do CMN/BC](https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/cmn-e-bc-anunciam-novas-regras-para-conter-endividamento-das-familias); [Agência Brasil, teto do rotativo (2024)](https://agenciabrasil.ebc.com.br/economia/noticia/2024-01/teto-do-rotativo-reduz-endividamento-mas-juros-continuam-altos).

### 2.5 Cheque especial
- **Teto:** 8% ao mês (≈ 152% a.a.) para pessoa física e MEI (Res. CMN 4.765/2019, vigente desde 06/01/2020).
- **No app:** educativo. O app ainda não sabe o saldo das contas. Quando souber, poderá alertar sobre saldo negativo.
- **Fonte:** [Res. CMN 4.765](https://normativos.bcb.gov.br/Lists/Normativos/Attachments/50875/Res_4765_v2_P.pdf).

### 2.6 Comprometimento da renda com dívidas
- **Referência:** especialistas usam **30% da renda líquida** como teto prudente para parcelas e dívidas. É um parâmetro, **não** regra do BC. As famílias brasileiras estão em ~29% (recorde da série desde 2005, set/2026). Em 25/11/2026 o BC descartou um teto geral e deixou o critério para cada banco.
- **No app:** soma as parcelas e faturas do próximo mês e divide pela renda. Acima de 30% vira alerta.
- **Fontes:** [InfoMoney](https://www.infomoney.com.br/economia/endividamento-familias-brasileiras-renda-comprometida/); [Agência Brasil](https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/cmn-e-bc-anunciam-novas-regras-para-conter-endividamento-das-familias).

### 2.7 Qual dívida pagar primeiro
- **Matemática ("avalanche"):** quitar primeiro a de **maior juro** economiza mais.
- **Comportamento ("bola de neve"):** o estudo de Gal e McShane (Kellogg, 2012), com ~6.000 pessoas, mostrou que quem quitava **as menores primeiro** tinha mais chance de zerar tudo, pela motivação das pequenas vitórias.
- **No app:** recomenda a avalanche quando há dívida muito cara (rotativo, cheque especial) e cita a bola de neve como alternativa para quem precisa de motivação.
- **Fonte:** [Kellogg School of Management](https://www.kellogg.northwestern.edu/news/blog/2012/08/07/the-snowball-approach-to-debt/).

### 2.8 Poupança × Selic
- **Regra da poupança (Lei 12.703/2012):** com Selic **acima de 8,5% a.a.**, rende **0,5% ao mês + TR** (~6,17% a.a. + TR). Com Selic até 8,5%, rende 70% da Selic + TR.
- **Hoje:** Selic em **13,75% a.a.** (Copom de 04/11/2026, mantida por unanimidade). Um título pós-fixado a 100% da Selic, mesmo com o IR máximo de 22,5%, rende ~10,7% a.a. líquido, bem acima da poupança.
- **No app:** se houver dinheiro na poupança e a Selic estiver acima de 8,5%, a dica mostra a diferença em reais por ano para o saldo da pessoa, de forma educativa (sem indicar produto ou instituição).
- **Fontes:** [Agência Brasil, Copom 11/2026](https://agenciabrasil.ebc.com.br/economia/noticia/2026-11/bc-surpreende-e-mantem-juros-basicos-em-1375-ao-ano); [Exame, regra da poupança](https://exame.com/invest/minhas-financas/poupanca-volta-a-rentabilidade-antiga-com-alta-da-selic).

### 2.9 Inflação e ganho real
- **IPCA:** **4,63%** em 12 meses (até out/2026, IBGE), acima do teto da meta (3% ± 1,5 p.p.).
- **Ideia:** dinheiro parado (conta, caixinha que não rende) **perde poder de compra**. O que importa é o ganho **acima** da inflação.
- **No app:** para caixinhas/aplicações sem atualização de valor há mais de 60 dias, sugere atualizar o valor para saber se o rendimento está acima da inflação.
- **Fonte:** [IBGE, IPCA de outubro/2026](https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/48568-ipca-fica-em-0-14-em-outubro).

### 2.10 Impostos da renda fixa
- **IR regressivo** sobre o rendimento: 22,5% (até 180 dias), 20% (181–360), 17,5% (361–720), 15% (acima de 720).
- **IOF:** só em resgates **antes de 30 dias**, também regressivo (de 96% do rendimento no 1º dia a 0% no 30º).
- **LCI/LCA** seguem isentas de IR para pessoa física (a MP 1.303/2025, que propunha tributar, perdeu a validade).
- **No app:** educativo. Quando a pessoa resgata uma aplicação poucos dias depois de guardar, lembra do IOF.
- **Fonte:** [Safra, tabela regressiva de IR e IOF](https://oespecialista.safra.com.br/tabela-regressiva-ir-iof-renda-fixa/); [Itaú, tributação](https://itau.com.br/investimentos/tipos-de-investimentos/tributacao-de-investimentos).

### 2.11 Garantia do FGC
- **Limite:** **R$ 250 mil por CPF por instituição** (ou conglomerado), com teto de **R$ 1 milhão a cada 4 anos**. Cobre poupança, CDB, LCI, LCA, entre outros. **Não** cobre Tesouro Direto (garantido pelo próprio governo), fundos, ações ou cripto.
- **No app:** se a soma em CDB/LCI/LCA/poupança passar de R$ 250 mil, lembra de não concentrar tudo numa instituição só.
- **Fonte:** [FGC, material de dez/2025](https://fgc.org.br/documents/d/guest/material-para-corretoras_versao-dezembro2025).

### 2.12 Risco e diversificação
- **Ideia:** ações, FIIs e cripto oscilam. Usá-los **antes** de ter reserva obriga a vender na baixa numa emergência.
- **No app:** se mais da metade do patrimônio estiver em renda variável/cripto e a reserva ainda não estiver completa, é um alerta.

## 3. Limites éticos e legais (valem para as regras e para o agente)

- **Recomendação de investimento é atividade regulada.** A consultoria de valores mobiliários (orientação **individualizada** sobre investimentos) é privativa de consultores registrados na CVM (Resolução CVM 19/2021). O Heidrun faz **educação financeira**:
  - explica conceitos;
  - mostra contas com os dados da pessoa;
  - fala de **categorias** (ex.: "títulos públicos atrelados à Selic", "renda fixa com liquidez diária");
  - **nunca** indica um ativo, fundo, ação, cripto ou instituição específica;
  - **nunca** diz "compre/venda X".
  - Fonte: [Resolução CVM 19 (consolidada)](https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/resolucoes/anexos/001/resol019consolid.pdf).
- **Sem alarmismo e sem culpa:** dívida é tratada como problema a resolver, com o próximo passo concreto.
- **Transparência:** toda dica mostra o "por quê" e a fonte. Números de mercado mostram a data.
- **Dados da pessoa:** as dicas por regras rodam **no próprio aparelho**. O agente com IA, se for criado, só envia dados com o consentimento explícito da pessoa.

## 4. O que fica para depois
- **Saldo das contas** (cheque especial, dinheiro parado em conta corrente): exige registrar saldos.
- **Feriados** no cálculo de dia útil.
- **Atualizar os números de mercado** automaticamente (APIs do BC/IBGE) em vez de manualmente.
