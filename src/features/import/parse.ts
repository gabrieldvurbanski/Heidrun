/**
 * LEITURA DO EXTRATO: transforma o arquivo do banco (OFX ou CSV) numa lista simples de
 * { data, descrição, valor com sinal }. Funções PURAS (testadas em parse.test.ts).
 *
 * - OFX: o formato "oficial" de extrato (quase todo banco exporta). Cada lançamento vem num
 *   bloco <STMTTRN> com data, valor, descrição e um código único (FITID).
 * - CSV: cada banco monta de um jeito; o app procura sozinho as colunas de data, descrição e valor.
 */

export type RawEntry = {
  date: string; // 'AAAA-MM-DD'
  description: string;
  /** Com sinal, como veio no extrato (negativo = saiu, na maioria dos bancos). */
  amountCents: number;
  /** Código do lançamento no banco (só no OFX). */
  bankId?: string;
};

export type ParseResult = {
  format: 'ofx' | 'csv';
  entries: RawEntry[];
  /** Linhas que não deu para entender (data ou valor inválido). */
  skipped: number;
  /** O OFX diz se é extrato de conta ou de cartão. */
  kind?: 'bank' | 'card';
};

export class ImportError extends Error {}

/** Bytes do arquivo -> texto. Tenta UTF-8; se não for, usa o padrão antigo do Windows (comum em OFX de banco). */
export function decodeBytes(bytes: ArrayBuffer | Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  return text.replace(/^﻿/, '');
}

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Data em vários formatos -> 'AAAA-MM-DD' (ou null se não for uma data real). */
export function parseDate(raw: string): string | null {
  const text = raw.trim();
  let y: number, m: number, d: number;
  let match = text.match(/^(\d{4})-(\d{2})-(\d{2})/) ?? text.match(/^(\d{4})(\d{2})(\d{2})/); // 2026-11-05 ou 20261105 (OFX)
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/); // 05/11/2026, 5/11/26, 05-11-2026
    if (!match) return null;
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (y < 100) y += 2000;
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Valor em vários formatos -> centavos com sinal (ou null).
 * Aceita "1.234,56", "-1234.56", "R$ 1.234,56", "(45,90)", "45,90 D" (débito) e "45,90 C" (crédito).
 */
export function parseAmount(raw: string): number | null {
  let text = raw.trim().replace(/\s/g, '').replace(/^R\$/i, '').replace(/R\$/i, '');
  if (!text) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(text)) {
    sign = -1;
    text = text.slice(1, -1);
  }
  if (/[dD]$/.test(text)) {
    sign = -1;
    text = text.slice(0, -1);
  } else if (/[cC]$/.test(text)) {
    text = text.slice(0, -1);
  }
  if (text.endsWith('-')) {
    sign = -sign;
    text = text.slice(0, -1);
  }
  if (text.startsWith('-')) {
    sign = -sign;
    text = text.slice(1);
  } else if (text.startsWith('+')) {
    text = text.slice(1);
  }
  if (!/^[\d.,]+$/.test(text)) return null;

  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  let normalized: string;
  if (lastComma > -1 && lastDot > -1) {
    // Os dois aparecem: o último é o separador de centavos.
    normalized = lastComma > lastDot ? text.replace(/\./g, '').replace(',', '.') : text.replace(/,/g, '');
  } else if (lastComma > -1) {
    normalized = text.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    normalized = text.replace(/\./g, ''); // "1.234" = mil duzentos e trinta e quatro
  } else {
    normalized = text;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return sign * Math.round(value * 100);
}

// ---------------------------------------------------------------------------
// OFX
// ---------------------------------------------------------------------------

function ofxField(block: string, tag: string): string | null {
  // OFX antigo (SGML) não fecha as tags simples: <TRNAMT>-45.90 (fim na quebra de linha ou na próxima tag).
  const match = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i'));
  const value = match?.[1]?.trim();
  return value ? value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') : null;
}

export function parseOfx(text: string): ParseResult {
  const blocks = text
    .split(/<STMTTRN>/i)
    .slice(1)
    .map((chunk) => chunk.split(/<\/STMTTRN>/i)[0]);
  if (!blocks.length) throw new ImportError('Não achei nenhum lançamento neste arquivo OFX.');
  const kind = /<CCSTMTRS>|<CREDITCARDMSGSRSV1>/i.test(text) ? 'card' : 'bank';
  const entries: RawEntry[] = [];
  let skipped = 0;
  for (const block of blocks) {
    const date = parseDate(ofxField(block, 'DTPOSTED') ?? '');
    const amountCents = parseAmount(ofxField(block, 'TRNAMT') ?? '');
    const memo = ofxField(block, 'MEMO');
    const name = ofxField(block, 'NAME');
    const description = (memo && name && !memo.includes(name) ? `${name} - ${memo}` : (memo ?? name ?? '')).replace(/\s+/g, ' ');
    if (!date || amountCents === null || amountCents === 0) {
      skipped++;
      continue;
    }
    entries.push({
      date,
      description: description || 'Sem descrição',
      amountCents,
      bankId: ofxField(block, 'FITID') ?? undefined,
    });
  }
  return { format: 'ofx', entries, skipped, kind };
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Separa as células de uma linha, respeitando "aspas" (onde o separador pode aparecer). */
function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

function detectDelimiter(lines: string[]): string {
  const sample = lines
    .slice(0, 15)
    .join('\n')
    .replace(/"[^"]*"/g, '');
  const counts = [';', ',', '\t'].map((d) => [d, sample.split(d).length - 1] as const);
  return counts.sort((a, b) => b[1] - a[1])[0][0];
}

/** `description` pode ter mais de uma coluna (ex.: "Histórico" + "Descrição" no Inter): juntamos as duas. */
type Columns = { date: number; description: number[]; amount?: number; debit?: number; credit?: number };

/** Acha as colunas pelo nome do cabeçalho (procura nas primeiras linhas: alguns bancos põem um "título" antes). */
function findHeader(rows: string[][]): { index: number; columns: Columns } | null {
  for (let index = 0; index < Math.min(rows.length, 15); index++) {
    const names = rows[index].map(normalize);
    const find = (test: (name: string) => boolean, taken: number[] = []) =>
      names.findIndex((n, i) => !taken.includes(i) && test(n));
    const date = find((n) => /^(data|date|dt)\b/.test(n));
    if (date < 0) continue;
    const amount = find((n) => /(valor|amount|quantia|montante)/.test(n) && !/saldo/.test(n), [date]);
    const debit = find((n) => /(debito|saida)/.test(n) && !/saldo/.test(n), [date]);
    const credit = find((n) => /(credito|entrada)/.test(n) && !/saldo/.test(n), [date]);
    const taken = [date, amount, debit, credit];
    // Ordem de preferência: "Descrição" primeiro; "Histórico"/"Lançamento" entram junto, antes dela.
    const main = find((n) => /(descri|title|titulo|estabelecimento|memo|detalhe)/.test(n), taken);
    const history = find((n) => /(historico|lancamento)/.test(n), [...taken, main]);
    const description = [history, main].filter((i) => i >= 0);
    if (!description.length || (amount < 0 && (debit < 0 || credit < 0))) continue;
    return {
      index,
      columns: amount >= 0 ? { date, description, amount } : { date, description, debit, credit },
    };
  }
  return null;
}

/** Linhas de saldo não são lançamentos. */
const BALANCE_LINE = /^(saldo|s a l d o)\b|saldo (anterior|do dia|final|disponivel)/;

export function parseCsv(text: string): ParseResult {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) throw new ImportError('O arquivo está vazio.');
  const delimiter = detectDelimiter(lines);
  const rows = lines.map((line) => splitCsvLine(line, delimiter));
  const header = findHeader(rows);
  if (!header) {
    throw new ImportError('Não reconheci as colunas deste CSV (data, descrição e valor). Se o banco oferecer OFX, prefira ele.');
  }
  const { columns } = header;
  const entries: RawEntry[] = [];
  let skipped = 0;
  for (const row of rows.slice(header.index + 1)) {
    const parts = columns.description.map((i) => (row[i] ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const description = [...new Set(parts)].join(' - ');
    if (BALANCE_LINE.test(normalize(description))) continue;
    const date = parseDate(row[columns.date] ?? '');
    let amountCents: number | null;
    if (columns.amount !== undefined) {
      amountCents = parseAmount(row[columns.amount] ?? '');
    } else {
      const debit = parseAmount(row[columns.debit!] ?? '');
      const credit = parseAmount(row[columns.credit!] ?? '');
      amountCents = debit ? -Math.abs(debit) : credit ? Math.abs(credit) : null;
    }
    if (!date || amountCents === null || amountCents === 0) {
      if (row.some((cell) => cell)) skipped++;
      continue;
    }
    entries.push({ date, description: description || 'Sem descrição', amountCents });
  }
  return { format: 'csv', entries, skipped };
}

/** Escolhe o leitor pelo conteúdo (não só pela extensão do arquivo). */
export function parseStatement(text: string): ParseResult {
  const result = /<OFX>|OFXHEADER|<STMTTRN>/i.test(text) ? parseOfx(text) : parseCsv(text);
  if (!result.entries.length) throw new ImportError('Não achei nenhum lançamento com data e valor neste arquivo.');
  return result;
}
