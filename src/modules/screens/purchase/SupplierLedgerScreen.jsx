import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from '../../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import { Fonts } from '../../browser'
import {  exportToCSV  } from '../../browser'
import { money, PURCHASE, todayText, usePurchaseApi, useStore } from '../../purchase/api';
import { ledgerStatementHtml, LEDGER_TYPE, sharePdf } from '../../purchase/documents';
import { Btn, C, DateField, Empty, Screen, Select, styles, Table, toastError, usePurchaseBack, useSupplierOptions, useCanOpen } from '../../purchase/ui';

const crDr = value => (value < 0 ? `${money(-value)} Dr` : `${money(value)} Cr`);
const fyStart = () => {
  const [, month, year] = todayText().split('-').map(Number);
  return `01-04-${month >= 4 ? year : year - 1}`;
};
// Where tapping a ledger line goes.
const OPEN = {
  invoice: id => ['PurchaseInvoiceScreen', { openId: id }], invoice_cancel: id => ['PurchaseInvoiceScreen', { openId: id }],
  payment: id => ['SupplierPaymentScreen', { openId: id }], payment_cancel: id => ['SupplierPaymentScreen', { openId: id }],
  debit_note: id => ['PurchaseNotesScreen', { type: 'debit', openDebitId: id }], debit_note_cancel: id => ['PurchaseNotesScreen', { type: 'debit', openDebitId: id }],
  credit_note: id => ['PurchaseNotesScreen', { type: 'credit', openCreditId: id }], credit_note_cancel: id => ['PurchaseNotesScreen', { type: 'credit', openCreditId: id }],
};

// Statement of account per supplier: every posted bill, note and payment in date order.
export default function SupplierLedgerScreen() {
  const api = usePurchaseApi();
  const navigation = useNavigation();
  const route = useRoute();
  const store = useStore();
  const { options: supplierOptions } = useSupplierOptions();
  const canOpen = useCanOpen();
  const [filters, setFilters] = useState({ supplierId: route.params?.supplierId ? String(route.params.supplierId) : null, fromDate: fyStart(), toDate: todayText() });
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const set = (key, value) => setFilters(current => ({ ...current, [key]: value }));
  useEffect(() => { if (route.params?.supplierId) set('supplierId', String(route.params.supplierId)); }, [route.params?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  usePurchaseBack(null);

  const load = useCallback(async () => {
    if (!filters.supplierId) { setLedger(null); return; }
    const id = ++request.current;
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.ledger(filters.supplierId), { fromDate: filters.fromDate, toDate: filters.toDate });
      if (id === request.current) setLedger(data);
    } catch (error) { toastError('Ledger', error, 'Could not load the ledger.'); }
    finally { if (id === request.current) setLoading(false); }
  }, [api, filters]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const rows = ledger ? [{ id: 'opening', date: ledger.from, docType: 'opening', docNumber: '', particulars: 'Opening balance', debit: 0, credit: 0, balance: ledger.opening }, ...ledger.entries] : [];
  const open = row => {
    const target = OPEN[row.docType];
    if (target) { const [screen, params] = target(String(row.docId)); if (!canOpen(screen)) return; navigation.navigate(screen, { ...params, at: Date.now() }); }
  };
  const exportExcel = () => exportToCSV(rows.map(row => ({ Date: row.date, Type: row.docType === 'opening' ? '' : LEDGER_TYPE[row.docType] || row.docType, 'Doc no': row.docNumber, Particulars: row.particulars, Debit: row.debit || '', Credit: row.credit || '', Balance: crDr(row.balance) })),
    null, `Ledger_${ledger.supplier.code}_${ledger.from}_${ledger.to}`, store.name, `Supplier Ledger — ${ledger.supplier.name}`, [{ label: 'Period', value: `${ledger.from} to ${ledger.to}` }, { label: 'Closing balance', value: crDr(ledger.closing) }]);

  return (
    <Screen title="Supplier Ledger" subtitle="Statement of account: every bill, note and payment with a running balance">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.grid, { alignItems: 'flex-end' }]}>
          <Select label="Supplier" required value={filters.supplierId} options={supplierOptions} searchFirst onChange={value => set('supplierId', value)} style={[local.filter, { flexBasis: 300 }]} />
          <DateField label="From" value={filters.fromDate} onChange={value => set('fromDate', value)} style={local.filter} />
          <DateField label="To" value={filters.toDate} onChange={value => set('toDate', value)} style={local.filter} />
          <View style={{ flex: 1 }} />
          <Btn label="Export Excel" icon="microsoft-excel" kind="secondary" disabled={!ledger} onPress={exportExcel} style={{ marginBottom: 10 }} />
          <Btn label="Statement (print / WhatsApp)" icon="share-variant-outline" disabled={!ledger} onPress={() => sharePdf(ledgerStatementHtml(ledger, store), `Ledger_${ledger.supplier.code}_${ledger.to}`)} style={{ marginBottom: 10 }} />
        </View>
        {!filters.supplierId ? <Empty icon="book-open-variant" text="Select a supplier to see the ledger." /> : null}
        {ledger ? (
          <>
            <View style={local.tiles}>
              {[['Opening balance', crDr(ledger.opening)], ['Credit (bills)', money(ledger.totals.credit)], ['Debit (payments, notes)', money(ledger.totals.debit)], ['Closing balance', crDr(ledger.closing), true]].map(([label, value, strong]) => (
                <View key={label} style={[local.tile, strong && local.tileStrong]}>
                  <Text style={[local.tileLabel, strong && { color: 'var(--muted-color)' }]}>{label}</Text>
                  <Text style={[local.tileValue, strong && { color: C.white }]}>{value}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.hint}>Cr = you owe the supplier · Dr = advance with the supplier. Tap a line to open the document.</Text>
            <Table rows={rows} loading={loading && !ledger} keyOf={row => String(row.id)} onRowPress={open} empty="No entries in this period."
              columns={[
                { key: 'date', title: 'Date', flex: 0.9 },
                { key: 'type', title: 'Type', flex: 1.3, render: row => (row.docType === 'opening' ? <Text style={styles.cellStrong}>Opening balance</Text> : <Text style={[styles.cell, /cancel/.test(row.docType) && { color: C.danger }]}>{LEDGER_TYPE[row.docType] || row.docType}</Text>) },
                { key: 'docNumber', title: 'Doc no', flex: 1, render: row => <Text style={styles.cellStrong}>{row.docNumber}</Text> },
                { key: 'particulars', title: 'Particulars', flex: 2.4, render: row => (row.docType === 'opening' ? '' : row.particulars) },
                { key: 'debit', title: 'Debit', align: 'right', render: row => (row.debit ? money(row.debit) : '') },
                { key: 'credit', title: 'Credit', align: 'right', render: row => (row.credit ? money(row.credit) : '') },
                { key: 'balance', title: 'Balance', align: 'right', flex: 1.2, render: row => <Text style={[styles.cellStrong, row.balance < 0 && { color: 'var(--module-warning)' }]}>{crDr(row.balance)}</Text> },
              ]} />
            {ledger.truncated ? <Text style={styles.warn}>Only the first 5,000 entries are shown. Choose a shorter period.</Text> : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const local = StyleSheet.create({
  filter: { flexBasis: 170, flexGrow: 0, marginBottom: 10 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: 'var(--dropdown-bg)', borderRadius: 10, borderWidth: 1, borderColor: C.border, padding: 12 },
  tileStrong: { backgroundColor: 'var(--blue)', borderColor: 'var(--blue)' },
  tileLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: C.muted },
  tileValue: { fontFamily: Fonts.FigtreeBold, fontSize: 18, marginTop: 4, color: C.text },
});
