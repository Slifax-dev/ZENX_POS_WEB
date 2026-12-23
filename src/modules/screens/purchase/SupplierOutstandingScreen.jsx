import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from '../../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import { Icon } from '../../browser'
import { Fonts } from '../../browser'
import {  exportToCSV  } from '../../browser'
import { balanceText, money, PURCHASE, todayText, usePurchaseApi, useStore } from '../../purchase/api';
import { BUCKET_LABEL, outstandingStatementHtml, sharePdf } from '../../purchase/documents';
import { Btn, C, Choice, DateField, Screen, Select, styles, Table, toastError, usePurchaseBack, useSupplierOptions, useCanOpen } from '../../purchase/ui';

const BUCKET_COLOR = { not_due: '#067647', d1_30: '#B54708', d31_60: '#C4320A', d61_90: '#B42318', d90_plus: '#7A271A' };
const amountCell = (value, color) => (value ? <Text style={[styles.cell, color && { color }]}>{money(value)}</Text> : <Text style={[styles.cell, { color: 'var(--muted-color)' }]}>—</Text>);

// Who you owe, how much, and how late — as on any past date.
export default function SupplierOutstandingScreen() {
  const api = usePurchaseApi();
  const navigation = useNavigation();
  const route = useRoute();
  const store = useStore();
  const { options: supplierOptions } = useSupplierOptions();
  const canOpen = useCanOpen();
  const canPay = canOpen('SupplierPaymentScreen', 'add'), canLedger = canOpen('SupplierLedgerScreen');
  const [view, setView] = useState('suppliers');
  const [filters, setFilters] = useState({ asOn: todayText(), supplierId: null, dueFrom: '', dueTo: '', overdueOnly: false });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const set = (key, value) => setFilters(current => ({ ...current, [key]: value }));
  useEffect(() => { if (route.params?.supplierId) { setFilters(current => ({ ...current, supplierId: String(route.params.supplierId) })); setView('bills'); } }, [route.params?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const result = await api.get(PURCHASE.outstanding, { asOn: filters.asOn, dueFrom: filters.dueFrom, dueTo: filters.dueTo, overdueOnly: filters.overdueOnly ? 1 : 0, ...(filters.supplierId ? { supplierId: filters.supplierId } : {}) });
      if (id === request.current) setData(result);
    } catch (error) { toastError('Outstanding', error, 'Could not load the outstanding.'); }
    finally { if (id === request.current) setLoading(false); }
  }, [api, filters]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  usePurchaseBack(useCallback(() => (view === 'bills' && filters.supplierId ? (setFilters(current => ({ ...current, supplierId: null })), setView('suppliers'), true) : false), [view, filters.supplierId]));

  const totals = data?.totals || {};
  const pay = supplierId => navigation.navigate('SupplierPaymentScreen', { open: 'new', supplierId: String(supplierId), at: Date.now() });
  const statement = supplier => sharePdf(outstandingStatementHtml(supplier, (data?.invoices || []).filter(row => String(row.supplierId) === String(supplier.supplierId)), data.asOn, store), `Outstanding_${supplier.code}_${data.asOn}`);
  const ledger = supplierId => navigation.navigate('SupplierLedgerScreen', { supplierId: String(supplierId), at: Date.now() });
  const showBills = supplierId => { set('supplierId', String(supplierId)); setView('bills'); };
  const exportExcel = () => {
    const meta = [{ label: 'As on', value: data?.asOn }, { label: 'Supplier', value: supplierOptions.find(option => option.value === filters.supplierId)?.label || 'All' }, { label: 'Overdue only', value: filters.overdueOnly ? 'Yes' : 'No' }];
    if (view === 'suppliers') {
      exportToCSV((data?.suppliers || []).map(row => ({ Supplier: row.name, Code: row.code, Opening: row.opening, 'Not due': row.not_due, '1-30': row.d1_30, '31-60': row.d31_60, '61-90': row.d61_90, '90+': row.d90_plus, Unallocated: row.unallocated, Balance: row.balance })), null, `Supplier_Outstanding_${data?.asOn}`, store.name, 'Supplier Outstanding', meta);
    } else {
      exportToCSV((data?.invoices || []).map(row => ({ Bill: row.number, Supplier: row.supplierName, 'Supplier bill': row.supplierInvoiceNo, 'Bill date': row.invoiceDate, 'Due date': row.dueDate, Amount: row.amount, Notes: row.adjusted, Paid: row.paid, Outstanding: row.outstanding, 'Overdue days': row.overdueDays })), null, `Outstanding_Bills_${data?.asOn}`, store.name, 'Outstanding Bills', meta);
    }
  };
  const tiles = [
    { label: 'Total outstanding', value: totals.balance, color: C.text, strong: true },
    { label: 'Overdue', value: totals.overdue, color: 'var(--module-danger)' },
    { label: 'Not due', value: totals.not_due, color: BUCKET_COLOR.not_due },
    { label: 'Opening balance', value: totals.opening, color: 'var(--text-color)' },
    ...Object.entries(BUCKET_LABEL).filter(([key]) => key !== 'not_due').map(([key, label]) => ({ label, value: totals[key], color: BUCKET_COLOR[key] })),
  ];

  return (
    <Screen title="Supplier Outstanding" subtitle={`What you owe each supplier as on ${data?.asOn || filters.asOn}, by how late it is`}
      right={<Choice options={[{ value: 'suppliers', label: 'By supplier' }, { value: 'bills', label: 'Bills' }]} value={view} onChange={setView} />}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.grid, { alignItems: 'flex-end' }]}>
          <DateField label="As on" value={filters.asOn} onChange={value => set('asOn', value)} style={local.filter} />
          <Select label="Supplier" value={filters.supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={value => set('supplierId', value)} style={[local.filter, { flexBasis: 240 }]} />
          <DateField label="Due from" value={filters.dueFrom} onChange={value => set('dueFrom', value)} allowFuture allowClear style={local.filter} />
          <DateField label="Due to" value={filters.dueTo} onChange={value => set('dueTo', value)} allowFuture allowClear style={local.filter} />
          <View style={[local.filter, local.switchBox]}><Switch value={filters.overdueOnly} onValueChange={value => set('overdueOnly', value)} /><Text style={styles.label}>Overdue only</Text></View>
          <Btn label="Export Excel" icon="microsoft-excel" kind="secondary" disabled={!data} onPress={exportExcel} style={{ marginBottom: 10 }} />
        </View>
        {[tiles.slice(0, 4), tiles.slice(4)].map((row, index) => (
        <View key={index} style={local.tiles}>
          {row.map(tile => (
            <View key={tile.label} style={[local.tile, tile.strong && local.tileStrong]}>
              <Text numberOfLines={1} style={[local.tileLabel, tile.strong && { color: 'var(--muted-color)' }]}>{tile.label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[local.tileValue, { color: tile.strong ? C.white : tile.color }]}>{tile.strong ? balanceText(tile.value || 0) : money(tile.value || 0)}</Text>
            </View>
          ))}
        </View>
        ))}
        {totals.unallocated ? <Text style={styles.note}>{totals.unallocated < 0 ? `${money(-totals.unallocated)} paid in advance or credited is not yet set against any bill.` : `${money(totals.unallocated)} is owed but not tied to a bill (for example a cancelled credit note).`}</Text> : null}
        {view === 'suppliers' ? (
          <Table rows={data?.suppliers || []} loading={loading && !data} keyOf={row => String(row.supplierId)} onRowPress={row => showBills(row.supplierId)} empty="Nothing is outstanding."
            columns={[
              { key: 'name', title: 'Supplier', flex: 2.2, minWidth: 160, keep: true, render: row => <View><Text style={styles.cellStrong}>{row.name}</Text><Text style={styles.cellSub}>{row.code} · {row.invoiceCount} bill{row.invoiceCount === 1 ? '' : 's'}{row.maxOverdueDays ? ` · oldest ${row.maxOverdueDays} days late` : ''}</Text></View> },
              { key: 'opening', title: 'Opening', align: 'right', minWidth: 90, priority: 95, render: row => amountCell(row.opening, '#475467') },
              ...Object.entries(BUCKET_LABEL).map(([key, label]) => ({ key, title: label.replace(' days', ''), align: 'right', minWidth: 90, render: row => amountCell(row[key], BUCKET_COLOR[key]) })),
              { key: 'unallocated', title: 'Advance', align: 'right', minWidth: 90, priority: 96, render: row => (row.unallocated < 0 ? <Text style={[styles.cell, { color: 'var(--module-warning)' }]}>{money(-row.unallocated)}</Text> : amountCell(row.unallocated)) },
              { key: 'balance', title: 'Balance', align: 'right', flex: 1.2, minWidth: 100, keep: true, render: row => <Text style={styles.cellStrong}>{balanceText(row.balance)}</Text> },
              { key: 'actions', title: '', width: 150, keep: true, align: 'right', render: row => (
                <View style={local.actions}>
                  {canLedger ? <TouchableOpacity onPress={() => ledger(row.supplierId)} style={local.iconBtn}><Icon name="book-open-variant" size={18} color={C.primary} /></TouchableOpacity> : null}
                  <TouchableOpacity onPress={() => statement(row)} style={local.iconBtn}><Icon name="share-variant-outline" size={18} color={C.primary} /></TouchableOpacity>
                  {row.balance > 0 && canPay ? <Btn small label="Pay" icon="cash-check" onPress={() => pay(row.supplierId)} /> : null}
                </View>
              ) },
            ]} />
        ) : (
          <Table rows={data?.invoices || []} loading={loading && !data} keyOf={row => String(row.invoiceId)} empty="No open bills for these filters."
            onRowPress={canOpen('PurchaseInvoiceScreen') ? row => navigation.navigate('PurchaseInvoiceScreen', { openId: String(row.invoiceId), at: Date.now() }) : undefined}
            columns={[
              { key: 'number', title: 'Bill', flex: 1.4, minWidth: 120, keep: true, render: row => <View><Text style={styles.cellStrong}>{row.number}</Text><Text style={styles.cellSub}>{row.supplierInvoiceNo}</Text></View> },
              { key: 'supplier', title: 'Supplier', flex: 1.8, minWidth: 140, render: row => <Text style={styles.cellStrong}>{row.supplierName}</Text> },
              { key: 'dueDate', title: 'Bill / due date', minWidth: 96, render: row => <View><Text style={styles.cell}>{row.invoiceDate}</Text><Text style={styles.cellSub}>due {row.dueDate}</Text></View> },
              { key: 'amount', title: 'Amount', align: 'right', minWidth: 100, render: row => <View style={{ alignItems: 'flex-end' }}><Text style={styles.cell}>{money(row.amount)}</Text>{row.paid ? <Text style={styles.cellSub}>paid {money(row.paid)}</Text> : null}{row.adjusted ? <Text style={styles.cellSub}>notes {money(-row.adjusted)}</Text> : null}</View> },
              { key: 'outstanding', title: 'Outstanding', align: 'right', minWidth: 100, keep: true, render: row => <Text style={styles.cellStrong}>{money(row.outstanding)}</Text> },
              { key: 'overdue', title: 'Overdue', align: 'right', minWidth: 76, render: row => <Text style={[styles.cellStrong, { color: BUCKET_COLOR[row.bucket] }]}>{row.overdueDays ? `${row.overdueDays} days` : 'Not due'}</Text> },
              { key: 'actions', title: '', width: 76, keep: true, align: 'right', render: row => (canPay ? <Btn small label="Pay" icon="cash-check" onPress={() => pay(row.supplierId)} /> : <View />) },
            ]} />
        )}
        {view === 'bills' && filters.supplierId && data?.suppliers?.[0] ? (
          <View style={styles.actions}>
            <Btn label="All suppliers" kind="secondary" icon="arrow-left" onPress={() => { set('supplierId', null); setView('suppliers'); }} />
            {canLedger ? <Btn label="View ledger" kind="secondary" icon="book-open-variant" onPress={() => ledger(data.suppliers[0].supplierId)} /> : null}
            <Btn label="Statement (print / WhatsApp)" kind="secondary" icon="share-variant-outline" onPress={() => statement(data.suppliers[0])} />
            {data.suppliers[0].balance > 0 && canPay ? <Btn label="Make payment" icon="cash-check" onPress={() => pay(data.suppliers[0].supplierId)} /> : null}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const local = StyleSheet.create({
  filter: { flexBasis: 160, flexGrow: 0, marginBottom: 10 },
  switchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: 'var(--dropdown-bg)', borderRadius: 10, borderWidth: 1, borderColor: C.border, padding: 12 },
  tileStrong: { backgroundColor: 'var(--blue)', borderColor: 'var(--blue)' },
  tileLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: C.muted },
  actions: { flexDirection: 'row', gap: 6, alignSelf: 'flex-end' },
  tileValue: { fontFamily: Fonts.FigtreeBold, fontSize: 17, marginTop: 4 },
  iconBtn: { width: 34, height: 32, borderRadius: 8, borderWidth: 1, borderColor: 'var(--border-color)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--dropdown-bg)' },
});
