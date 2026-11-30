import { describe, expect, it } from 'vitest';

import { decodeBytes, ImportError, parseAmount, parseDate, parseStatement } from './parse';
import { buildImportRows, descriptionKey, suggestCategory, toInsert, type Destination } from './prepare';

describe('parseAmount', () => {
  it.each([
    ['1.234,56', 123456],
    ['-1.234,56', -123456],
    ['R$ 45,90', 4590],
    ['-R$ 45,90', -4590],
    ['(45,90)', -4590],
    ['45,90 D', -4590],
    ['45,90 C', 4590],
    ['-45.90', -4590],
    ['1,234.56', 123456],
    ['1.234', 123400],
    ['12', 1200],
    ['45,90-', -4590],
  ])('%s -> %i', (raw, cents) => expect(parseAmount(raw)).toBe(cents));
  it('recusa o que não é número', () => {
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
});

describe('parseDate', () => {
  it.each([
    ['05/11/2026', '2026-11-05'],
    ['5/11/26', '2026-11-05'],
    ['2026-11-05', '2026-11-05'],
    ['2026-11-05T10:00:00', '2026-11-05'],
    ['20261105120000[-3:BRT]', '2026-11-05'],
    ['05-11-2026', '2026-11-05'],
  ])('%s -> %s', (raw, iso) => expect(parseDate(raw)).toBe(iso));
  it('recusa datas que não existem', () => {
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('Saldo')).toBeNull();
  });
});

describe('decodeBytes', () => {
  it('lê UTF-8 e também o padrão antigo do Windows (acentos de OFX de banco)', () => {
    expect(decodeBytes(new TextEncoder().encode('﻿Padaria São João'))).toBe('Padaria São João');
    const latin1 = Uint8Array.from([0x53, 0xe3, 0x6f]); // "São" em windows-1252
    expect(decodeBytes(latin1)).toBe('São');
  });
});

const OFX_BANK = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261103120000[-3:BRT]
<TRNAMT>-45.90
<FITID>abc-1
<MEMO>Compra no débito - PADARIA PAO QUENTE
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261105
<TRNAMT>4000.00
<FITID>abc-2
<MEMO>Salario Empresa X
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261110
<TRNAMT>-1200,00
<FITID>abc-3
<MEMO>Pagamento de fatura
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261111
<TRNAMT>-500.00
<FITID>abc-4
<MEMO>Aplicação RDB
</STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

const OFX_CARD = `<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261020</DTPOSTED><TRNAMT>-89.90</TRNAMT><FITID>c1</FITID><NAME>IFOOD *Restaurante</NAME></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261021</DTPOSTED><TRNAMT>-55.00</TRNAMT><FITID>c2</FITID><NAME>UBER *TRIP</NAME></STMTTRN>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261025</DTPOSTED><TRNAMT>800.00</TRNAMT><FITID>c3</FITID><NAME>Pagamento recebido</NAME></STMTTRN>
</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;

describe('parseStatement: OFX', () => {
  it('extrato de conta (formato antigo, sem fechar as tags)', () => {
    const result = parseStatement(OFX_BANK);
    expect(result).toMatchObject({ format: 'ofx', kind: 'bank', skipped: 0 });
    expect(result.entries[0]).toEqual({
      date: '2026-11-03',
      description: 'Compra no débito - PADARIA PAO QUENTE',
      amountCents: -4590,
      bankId: 'abc-1',
    });
    expect(result.entries.map((e) => e.amountCents)).toEqual([-4590, 400000, -120000, -50000]);
  });

  it('extrato de cartão (formato XML)', () => {
    const result = parseStatement(OFX_CARD);
    expect(result.kind).toBe('card');
    expect(result.entries.map((e) => [e.description, e.amountCents])).toEqual([
      ['IFOOD *Restaurante', -8990],
      ['UBER *TRIP', -5500],
      ['Pagamento recebido', 80000],
    ]);
  });
});

describe('parseStatement: CSV', () => {
  it('fatura do Nubank (vírgula, valores positivos = compras)', () => {
    const csv =
      'date,title,amount\n2026-10-20,Mercado Dia,152.30\n2026-10-21,"Uber, viagem",23.5\n2026-10-25,Pagamento recebido,-800\n';
    const result = parseStatement(csv);
    expect(result.format).toBe('csv');
    expect(result.entries.map((e) => [e.date, e.description, e.amountCents])).toEqual([
      ['2026-10-20', 'Mercado Dia', 15230],
      ['2026-10-21', 'Uber, viagem', 2350],
      ['2026-10-25', 'Pagamento recebido', -80000],
    ]);
  });

  it('conta do Nubank: ignora a coluna "Identificador" (é um código, não a descrição)', () => {
    const csv = 'Data,Valor,Identificador,Descrição\n03/11/2026,-45.90,6543-aaaa,Compra no débito - Padaria\n';
    expect(parseStatement(csv).entries[0]).toMatchObject({ description: 'Compra no débito - Padaria', amountCents: -4590 });
  });

  it('banco com título antes do cabeçalho, ";" e vírgula decimal; junta Histórico + Descrição; pula saldo', () => {
    const csv = [
      'Extrato Conta Corrente',
      'Conta ;12345-6',
      '',
      'Data Lançamento;Histórico;Descrição;Valor;Saldo',
      '03/11/2026;Pix enviado;Fulano de Tal;-150,00;1.850,00',
      '04/11/2026;Saldo do dia;;;1.850,00',
      '05/11/2026;Pix recebido;Cliente;1.000,00;2.850,00',
      'xx/11/2026;Linha estranha;;10,00;',
    ].join('\r\n');
    const result = parseStatement(csv);
    expect(result.entries.map((e) => [e.description, e.amountCents])).toEqual([
      ['Pix enviado - Fulano de Tal', -15000],
      ['Pix recebido - Cliente', 100000],
    ]);
    expect(result.skipped).toBe(1);
  });

  it('colunas separadas de débito e crédito', () => {
    const csv = 'Data;Descrição;Débito;Crédito\n03/11/2026;Farmácia;35,00;\n04/11/2026;Reembolso;;20,00\n';
    expect(parseStatement(csv).entries.map((e) => e.amountCents)).toEqual([-3500, 2000]);
  });

  it('avisa quando não reconhece o arquivo', () => {
    expect(() => parseStatement('a;b;c\n1;2;3')).toThrow(ImportError);
    expect(() => parseStatement('<OFX></OFX>')).toThrow(ImportError);
  });
});

const categories = [
  { id: 'merc', name: 'Mercado', type: 'expense' as const },
  { id: 'rest', name: 'Restaurantes', type: 'expense' as const },
  { id: 'transp', name: 'Transporte', type: 'expense' as const },
  { id: 'assin', name: 'Assinaturas', type: 'expense' as const },
  { id: 'compras', name: 'Compras', type: 'expense' as const },
  { id: 'outros', name: 'Outros', type: 'expense' as const },
  { id: 'sal', name: 'Salário', type: 'income' as const },
  { id: 'outras', name: 'Outras entradas', type: 'income' as const },
];

describe('categoria sugerida', () => {
  const none = new Map<string, string>();
  it('palavras conhecidas, com as mais específicas primeiro', () => {
    expect(suggestCategory('IFOOD *Restaurante', 'expense', categories, none)).toBe('rest');
    expect(suggestCategory('UBER *TRIP', 'expense', categories, none)).toBe('transp');
    expect(suggestCategory('Amazon Prime Video', 'expense', categories, none)).toBe('assin');
    expect(suggestCategory('AMAZON MKTPLACE', 'expense', categories, none)).toBe('compras');
    expect(suggestCategory('Mercado Livre', 'expense', categories, none)).toBe('compras');
    expect(suggestCategory('Supermercado Bom Preço', 'expense', categories, none)).toBe('merc');
    expect(suggestCategory('Salario Empresa X', 'income', categories, none)).toBe('sal');
  });
  it('sem pista: Outros / Outras entradas', () => {
    expect(suggestCategory('Pix enviado - Fulano', 'expense', categories, none)).toBe('outros');
    expect(suggestCategory('Pix recebido - Cliente', 'income', categories, none)).toBe('outras');
  });
  it('o que a pessoa já usou vale mais que a palavra', () => {
    const learned = new Map([[`expense:${descriptionKey('PIX ENVIADO - Padaria Pao Quente')}`, 'rest']]);
    expect(suggestCategory('Compra no débito - PADARIA PAO QUENTE', 'expense', categories, learned)).toBe('rest');
  });
});

describe('buildImportRows', () => {
  const account: Destination = { kind: 'account', accountId: 'cc' };
  const card: Destination = { kind: 'card', cardId: 'nu', paymentAccountId: 'cc' };

  it('conta: negativo é gasto; fatura e aplicação ficam de fora, com o motivo', () => {
    const rows = buildImportRows(parseStatement(OFX_BANK).entries, { destination: account, categories, existing: [] });
    expect(rows.map((r) => [r.type, r.amountCents, r.include, r.note])).toEqual([
      ['expense', 4590, true, null],
      ['income', 400000, true, null],
      ['expense', 120000, false, 'Pagamento de fatura: as compras do cartão já contam'],
      ['expense', 50000, false, 'Aplicação ou resgate: registre em Investir'],
    ]);
    expect(rows[0].externalId).toBe('ofx:cc:abc-1');
    expect(rows[1].categoryId).toBe('sal');
  });

  it('cartão: o sinal da maioria é compra (vale para OFX e para o CSV do Nubank); pagamento fica de fora', () => {
    const ofx = buildImportRows(parseStatement(OFX_CARD).entries, { destination: card, categories, existing: [] });
    expect(ofx.map((r) => [r.type, r.include, r.note])).toEqual([
      ['expense', true, null],
      ['expense', true, null],
      ['income', false, 'Pagamento da fatura'],
    ]);
    const csv = buildImportRows(
      parseStatement('date,title,amount\n2026-10-20,Mercado Dia,152.30\n2026-10-21,Uber,23.5\n2026-10-25,Pagamento recebido,-800')
        .entries,
      {
        destination: card,
        categories,
        existing: [],
      },
    );
    expect(csv.map((r) => [r.type, r.include])).toEqual([
      ['expense', true],
      ['expense', true],
      ['income', false],
    ]);
  });

  it('"inverter sinais" troca gasto e entrada', () => {
    const rows = buildImportRows([{ date: '2026-11-03', description: 'X', amountCents: -1000 }], {
      destination: account,
      categories,
      existing: [],
      invert: true,
    });
    expect(rows[0].type).toBe('income');
  });

  it('não importa duas vezes: já importado e "parece já registrado" à mão (±3 dias, mesmo valor e lugar)', () => {
    const existing = [
      {
        type: 'expense' as const,
        amount_cents: 4590,
        occurred_on: '2026-11-01',
        description: 'padaria',
        category_id: 'rest',
        account_id: 'cc',
        credit_card_id: null,
        external_id: null,
      },
      {
        type: 'income' as const,
        amount_cents: 400000,
        occurred_on: '2026-11-05',
        description: null,
        category_id: 'sal',
        account_id: 'cc',
        credit_card_id: null,
        external_id: 'ofx:cc:abc-2',
      },
      // mesmo valor, mas em outro lugar (cartão): não conta
      {
        type: 'expense' as const,
        amount_cents: 4590,
        occurred_on: '2026-11-03',
        description: null,
        category_id: null,
        account_id: 'cc',
        credit_card_id: 'nu',
        external_id: null,
      },
    ];
    const rows = buildImportRows(parseStatement(OFX_BANK).entries, { destination: account, categories, existing });
    expect(rows[0]).toMatchObject({ include: false, note: 'Parece já registrado' });
    expect(rows[1]).toMatchObject({ include: false, note: 'Já importado antes' });
  });

  it('CSV: código calculado, estável e único mesmo com linhas iguais no arquivo', () => {
    const entries = [
      { date: '2026-11-03', description: 'Café', amountCents: -800 },
      { date: '2026-11-03', description: 'Café', amountCents: -800 },
    ];
    const rows = buildImportRows(entries, { destination: account, categories, existing: [] });
    expect(rows.map((r) => r.externalId)).toEqual(['csv:cc:2026-11-03:-800:cafe', 'csv:cc:2026-11-03:-800:cafe:2']);
    expect(buildImportRows(entries, { destination: account, categories, existing: [] })[1].externalId).toBe(rows[1].externalId);
  });

  it('vira o lançamento certo para gravar (no cartão, com a conta que paga a fatura)', () => {
    const [row] = buildImportRows(parseStatement(OFX_CARD).entries, { destination: card, categories, existing: [] });
    expect(toInsert(row, card)).toEqual({
      type: 'expense',
      amount_cents: 8990,
      occurred_on: '2026-10-20',
      description: 'IFOOD *Restaurante',
      category_id: 'rest',
      account_id: 'cc',
      credit_card_id: 'nu',
      external_id: 'ofx:nu:c1',
    });
  });
});
