import { useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeftRight, CheckSquare, FileUp, Square } from 'lucide-react-native';

import { ErrorState, LoadingState } from '@/components/load-state';
import { ScreenHeader, TOP_GAP } from '@/components/screen';
import { AppText } from '@/components/ui/app-text';
import { ChipSelect } from '@/components/ui/chip-select';
import { Glass } from '@/components/ui/glass';
import { PrimaryButton } from '@/components/ui/primary-button';
import { showToast } from '@/features/feedback/toast';
import {
  friendlyError,
  undoImport,
  useAccounts,
  useCategories,
  useCreditCards,
  useImportTransactions,
  useTransactionsForImport,
} from '@/features/finance/api';
import { ImportError, decodeBytes, parseStatement, type ParseResult } from '@/features/import/parse';
import { pickStatementFile } from '@/features/import/pick-file';
import { buildImportRows, toInsert, type Destination, type ImportRow } from '@/features/import/prepare';
import { addDays, formatBRDate, todayISO } from '@/lib/dates';
import { formatBRL } from '@/lib/money';
import { glass, palette, tint } from '@/theme/palette';
import { useTheme } from '@/theme/theme-provider';

type Override = { include?: boolean; categoryId?: string | null };

/**
 * Importar extrato (OFX ou CSV): escolhe de onde é, escolhe o arquivo, revê a prévia
 * (categoria sugerida, repetidos e o que fica de fora) e importa. Dá para desfazer pelo aviso.
 */
export default function ImportScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const accounts = useAccounts();
  const cards = useCreditCards();
  const categories = useCategories();
  const importer = useImportTransactions();

  const [source, setSource] = useState('');
  const [file, setFile] = useState<{ name: string; result: ParseResult } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [invert, setInvert] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [openKey, setOpenKey] = useState<string | null>(null);

  // Período do extrato (+ uns dias de folga) e 6 meses antes, para aprender as categorias da pessoa.
  const dates = file?.result.entries.map((e) => e.date).sort() ?? [];
  const first = dates[0];
  const last = dates[dates.length - 1];
  const sixMonthsAgo = addDays(todayISO(), -183);
  const from = first ? (addDays(first, -5) < sixMonthsAgo ? addDays(first, -5) : sixMonthsAgo) : null;
  const existing = useTransactionsForImport(from, last ? addDays(last, 5) : null);

  const sourceOptions = [
    ...(accounts.data ?? []).map((a) => ({ value: `account:${a.id}`, label: a.name })),
    ...(cards.data ?? []).map((c) => ({ value: `card:${c.id}`, label: `${c.name} (cartão)` })),
  ];
  const card = source.startsWith('card:') ? cards.data?.find((c) => `card:${c.id}` === source) : undefined;
  const destination: Destination | null = card
    ? { kind: 'card', cardId: card.id, paymentAccountId: card.payment_account_id }
    : source.startsWith('account:')
      ? { kind: 'account', accountId: source.slice(8) }
      : null;

  const baseRows =
    file && destination && existing.data && categories.data
      ? buildImportRows(file.result.entries, { destination, categories: categories.data, existing: existing.data, invert })
      : null;
  const rows: ImportRow[] | null = baseRows?.map((row) => ({ ...row, ...overrides[row.externalId] })) ?? null;
  const chosen = rows?.filter((r) => r.include) ?? [];
  const spent = chosen.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amountCents, 0);
  const received = chosen.filter((r) => r.type === 'income').reduce((s, r) => s + r.amountCents, 0);
  const skipped = (rows?.length ?? 0) - chosen.length;
  const categoryName = (id: string | null) => categories.data?.find((c) => c.id === id)?.name ?? 'Sem categoria';

  // O OFX diz se é de conta ou de cartão: avisa se não bate com o que a pessoa escolheu.
  const kindMismatch =
    file?.result.kind && destination
      ? file.result.kind === 'card' && destination.kind === 'account'
        ? 'Este arquivo parece ser de cartão de crédito, mas você escolheu uma conta.'
        : file.result.kind === 'bank' && destination.kind === 'card'
          ? 'Este arquivo parece ser de conta, mas você escolheu um cartão.'
          : null
      : null;

  const onPick = async () => {
    setFileError(null);
    try {
      const picked = await pickStatementFile();
      const result = parseStatement(decodeBytes(picked.bytes));
      setFile({ name: picked.name, result });
      setOverrides({});
      setInvert(false);
      // Se o OFX diz que é de cartão e só existe um cartão, já escolhe ele.
      if (!source && result.kind === 'card' && cards.data?.length === 1) setSource(`card:${cards.data[0].id}`);
    } catch (error) {
      setFile(null);
      setFileError(error instanceof ImportError || error instanceof Error ? error.message : 'Não deu para ler este arquivo.');
    }
  };

  const setRow = (key: string, change: Override) => setOverrides((all) => ({ ...all, [key]: { ...all[key], ...change } }));

  const onImport = () => {
    if (!destination || !chosen.length) return;
    importer.mutate(
      chosen.map((row) => toInsert(row, destination)),
      {
        onSuccess: (ids) => {
          showToast({
            message:
              ids.length === chosen.length
                ? `${ids.length} lançamentos importados.`
                : `${ids.length} importados (${chosen.length - ids.length} já existiam).`,
            action: ids.length
              ? {
                  label: 'Desfazer',
                  onPress: async () => {
                    try {
                      await undoImport(ids);
                      showToast({ message: 'Importação desfeita.' });
                    } catch {
                      showToast({ message: 'Não deu para desfazer agora. Apague pelo Extrato.' });
                    }
                  },
                }
              : undefined,
          });
          router.replace('/transacoes');
        },
      },
    );
  };

  const loadError = accounts.error ?? cards.error ?? categories.error ?? existing.error;

  return (
    <View className="flex-1">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + TOP_GAP, paddingBottom: 24 }}>
        <View className="w-full max-w-[520px] gap-6 self-center px-5">
          <ScreenHeader title="Importar extrato" />

          <View className="gap-2">
            <AppText tone="muted">
              No app ou site do banco, abra o extrato da conta (ou a fatura do cartão) e procure Exportar, Salvar ou Compartilhar.
              Escolha o formato OFX (o mais completo) ou CSV, e salve no aparelho.
            </AppText>
          </View>

          {loadError ? (
            <ErrorState
              message={friendlyError(loadError)}
              onRetry={() => [accounts, cards, categories, existing].forEach((q) => q.refetch())}
            />
          ) : !accounts.data || !cards.data || !categories.data ? (
            <LoadingState />
          ) : (
            <>
              <ChipSelect label="De onde é o extrato?" options={sourceOptions} value={source || null} onChange={setSource} />

              <View className="gap-2">
                <PrimaryButton
                  label={file ? 'Escolher outro arquivo' : 'Escolher arquivo (.ofx ou .csv)'}
                  variant={file ? 'ghost' : 'primary'}
                  onPress={onPick}
                />
                {Platform.OS !== 'web' && (
                  <AppText variant="caption" tone="muted">
                    Por enquanto, a importação funciona pelo navegador (no iPhone, pelo app instalado da web).
                  </AppText>
                )}
                {fileError && (
                  <AppText tone="expense" accessibilityLiveRegion="polite">
                    {fileError}
                  </AppText>
                )}
                {file && (
                  <AppText variant="caption" tone="muted">
                    {file.name}: {file.result.entries.length} lançamentos de {formatBRDate(first!)} a {formatBRDate(last!)}
                    {file.result.skipped ? ` (${file.result.skipped} linhas não reconhecidas)` : ''}.
                  </AppText>
                )}
                {kindMismatch && <AppText tone="expense">{kindMismatch}</AppText>}
              </View>

              {file && !destination && (
                <AppText tone="primary">Agora escolha acima de qual conta ou cartão é este extrato.</AppText>
              )}
              {file && destination && !rows && <LoadingState />}

              {rows && (
                <View className="gap-3">
                  <Glass tint="amber" radius={20} className="gap-1 px-4 py-3">
                    <AppText variant="bodyStrong">
                      {chosen.length} para importar{skipped ? ` · ${skipped} de fora` : ''}
                    </AppText>
                    <AppText variant="caption" style={{ color: palette.onAmberMuted }}>
                      Gastos {formatBRL(spent)} · Entradas {formatBRL(received)}. Toque numa linha para marcar ou desmarcar, e na
                      categoria para trocar.
                    </AppText>
                  </Glass>

                  <Pressable
                    onPress={() => setInvert((v) => !v)}
                    accessibilityRole="button"
                    className="min-h-[36px] flex-row items-center gap-1.5 self-start active:opacity-70">
                    <ArrowLeftRight size={15} color={colors.primaryStrong} />
                    <AppText variant="label" tone="primary" className="font-sans-semibold">
                      {invert ? 'Desfazer inversão de sinais' : 'Gastos e entradas vieram trocados? Inverter'}
                    </AppText>
                  </Pressable>

                  <Glass className="py-1">
                    {rows.map((row, index) => (
                      <View
                        key={row.externalId}
                        className="gap-2 px-4 py-3"
                        style={
                          index < rows.length - 1
                            ? { borderBottomWidth: 1, borderBottomColor: tint.hairline }
                            : undefined
                        }>
                        <Pressable
                          onPress={() => setRow(row.externalId, { include: !row.include })}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: row.include }}
                          accessibilityLabel={`${row.description}, ${formatBRL(row.amountCents)}, ${formatBRDate(row.date)}`}
                          className="flex-row items-start gap-3 active:opacity-70"
                          style={{ opacity: row.include ? 1 : 0.55 }}>
                          {row.include ? (
                            <CheckSquare size={20} color={colors.primaryStrong} style={{ marginTop: 1 }} />
                          ) : (
                            <Square size={20} color={colors.inkMuted} style={{ marginTop: 1 }} />
                          )}
                          <View className="flex-1 gap-0.5">
                            <AppText numberOfLines={2}>{row.description}</AppText>
                            <AppText variant="caption" tone="muted">
                              {formatBRDate(row.date)}
                              {row.note ? ` · ${row.note}` : ''}
                            </AppText>
                          </View>
                          <AppText variant="bodyStrong" tone={row.type === 'income' ? 'income' : 'default'}>
                            {row.type === 'income' ? '+' : '−'} {formatBRL(row.amountCents)}
                          </AppText>
                        </Pressable>
                        {row.include && (
                          <Pressable
                            onPress={() => setOpenKey((k) => (k === row.externalId ? null : row.externalId))}
                            accessibilityRole="button"
                            accessibilityLabel={`Categoria: ${categoryName(row.categoryId)}. Toque para trocar.`}
                            className="ml-8 self-start rounded-full border px-3 py-1 active:opacity-70"
                            style={{ borderColor: glass.border, backgroundColor: glass.fill }}>
                            <AppText variant="caption">{categoryName(row.categoryId)}</AppText>
                          </Pressable>
                        )}
                        {openKey === row.externalId && row.include && (
                          <View className="ml-8">
                            <ChipSelect
                              label="Categoria"
                              options={(categories.data ?? [])
                                .filter((c) => c.type === row.type)
                                .map((c) => ({ value: c.id, label: c.name }))}
                              value={row.categoryId}
                              onChange={(value) => {
                                setRow(row.externalId, { categoryId: value });
                                setOpenKey(null);
                              }}
                            />
                          </View>
                        )}
                      </View>
                    ))}
                  </Glass>
                  <AppText variant="caption" tone="muted">
                    Fica de fora, já desmarcado: o que já está no app, pagamento de fatura (as compras do cartão já contam uma a
                    uma) e aplicações/resgates (registre em Investir). Se quiser, marque de novo.
                  </AppText>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {rows && destination && (
        <View
          className="w-full max-w-[520px] gap-1.5 self-center px-4 pt-2"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          {importer.error && <AppText tone="expense">{friendlyError(importer.error)}</AppText>}
          <PrimaryButton
            label={
              chosen.length
                ? `Importar ${chosen.length} ${chosen.length === 1 ? 'lançamento' : 'lançamentos'}`
                : 'Nada marcado para importar'
            }
            onPress={onImport}
            loading={importer.isPending}
            disabled={!chosen.length}
          />
          <View className="flex-row items-center justify-center gap-1">
            <FileUp size={12} color={colors.inkMuted} />
            <AppText variant="caption" tone="muted">
              Importar de novo o mesmo extrato não duplica nada.
            </AppText>
          </View>
        </View>
      )}
    </View>
  );
}
