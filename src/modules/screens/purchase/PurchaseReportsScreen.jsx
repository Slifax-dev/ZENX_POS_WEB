import '../../components/reports.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from '../../native';
import {  useNavigation  } from '../../browser'
import { Fonts } from '../../browser'
import ApiServices from '../../../api/apiServices'
import {HelperModule} from '../../browser'
import {  exportToCSV, exportToPDF  } from '../../browser'
import { CUSTOM_PERIOD, periodOf, periodOptions, periods } from '../../utils/periods';
import { money, PURCHASE, qty, STATUS, todayText, usePurchaseApi, useStore } from '../../purchase/api';
import { Badge, Btn, C, DateField, Empty, Field, Screen, Select, styles, Table, toastError, usePurchaseBack, useSupplierOptions, useCanOpen } from '../../purchase/ui';

const monthStart = () => `01-${todayText().slice(3)}`;
const STATUS_OPTIONS = {
  purchase_register: ['unpaid', 'partially_paid', 'paid', 'cancelled'],
  po_register: ['draft', 'pending_approval', 'approved', 'partially_received', 'received', 'closed', 'cancelled'],
  grn_register: ['draft', 'posted', 'cancelled'],
  return_register: ['draft', 'pending_debit_note', 'completed', 'cancelled'],
  debit_note_register: ['draft', 'posted', 'sent', 'acknowledged', 'settled', 'cancelled'],
  credit_note_register: ['draft', 'posted', 'cancelled'],
  payment_register: ['posted', 'cancelled'],
};
const MOVEMENT = { dead: { label: 'Dead', color: 'var(--module-danger)', background: 'var(--module-error-bg)' }, slow: { label: 'Slow', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' } };
// Supplier Outstanding and Ledger have their own screens; they are listed here too.
const LINKS = [
  { key: 'link:outstanding', group: 'Accounts', title: 'Supplier Outstanding', description: 'Invoice-wise dues with ageing.', screen: 'SupplierOutstandingScreen' },
  { key: 'link:ledger', group: 'Accounts', title: 'Supplier Ledger', description: 'Full statement of account per supplier.', screen: 'SupplierLedgerScreen' },
];

const defaultFilters = () => ({ fromDate: monthStart(), toDate: todayText(), supplierId: null, status: null, categoryId: null, brandId: null, search: '' });

const formatCell = (type, value) => {
  if (value === null || value === undefined || value === '') return '';
  if (type === 'money') return money(value);
  if (type === 'qty') return qty(value);
  if (type === 'percent') return `${Number(value).toFixed(2).replace(/\.00$/, '')}%`;
  return String(value);
};

// One screen for every purchase report: pick a report, set filters, view, export.
export default function PurchaseReportsScreen() {
  const api = usePurchaseApi();
  const { postMethod } = HelperModule();
  const navigation = useNavigation();
  const store = useStore();
  const { options: supplierOptions } = useSupplierOptions();
  const canOpen = useCanOpen();
  const [catalogue, setCatalogue] = useState([]);
  const [key, setKey] = useState('purchase_register');
  const [filters, setFilters] = useState(defaultFilters);
  // True once the user asks to type the dates themselves.
  const [customDates, setCustomDates] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const request = useRef(0);
  usePurchaseBack(null);
  const set = (name, value) => setFilters(current => ({ ...current, [name]: value }));
  // Product search runs from 3 letters (or when cleared), a moment after typing stops.
  useEffect(() => {
    const text = searchText.trim();
    if (text && text.length < 3) return undefined;
    const timer = setTimeout(() => setFilters(current => (current.search === text ? current : { ...current, search: text })), 400);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    api.get(PURCHASE.reports).then(list => setCatalogue(list || [])).catch(error => toastError('Reports', error, 'Could not load the reports.'));
    // Product filters; quietly skipped if the masters cannot be read.
    postMethod(ApiServices.zenxposGetCategories, { searchStr: '', status: 1, page: '' }).then(response => setCategories((response?.data?.categories || []).map(item => ({ value: String(item.id), label: item.categoryName })))).catch(() => {});
    postMethod(ApiServices.zenxposGetBrands, { searchStr: '', status: 1, page: '' }).then(response => setBrands((response?.data?.brands || []).map(item => ({ value: String(item.id), label: item.brandName })))).catch(() => {});
  }, [api]); // eslint-disable-line react-hooks/exhaustive-deps

  const meta = useMemo(() => catalogue.find(report => report.key === key), [catalogue, key]);
  const uses = name => !!meta?.filters?.includes(name);
  const load = useCallback(async () => {
    if (!meta) return;
    const id = ++request.current;
    setLoading(true);
    try {
      const params = {
        ...(meta.filters.includes('dates') ? { fromDate: filters.fromDate, toDate: filters.toDate } : {}),
        ...(filters.supplierId ? { supplierId: filters.supplierId } : {}), ...(filters.status && STATUS_OPTIONS[key] ? { status: filters.status } : {}),
        ...(meta.filters.includes('product') && filters.categoryId ? { categoryId: filters.categoryId } : {}), ...(meta.filters.includes('product') && filters.brandId ? { brandId: filters.brandId } : {}),
        ...(meta.filters.includes('product') && filters.search ? { search: filters.search } : {}),
      };
      const data = await api.get(PURCHASE.report(key), params);
      if (id === request.current) setResult(data);
    } catch (error) { if (id === request.current) { setResult(null); toastError(meta.title, error, 'Could not run the report.'); } }
    finally { if (id === request.current) setLoading(false); }
  }, [api, key, meta, filters]);
  useEffect(() => { load(); }, [load]);

  const choose = item => {
    if (item.screen) { navigation.navigate(item.screen, { at: Date.now() }); return; }
    setResult(null); set('status', null); setKey(item.key);
  };
  const groups = useMemo(() => {
    const all = [...catalogue, ...LINKS.filter(link => canOpen(link.screen))];
    return [...new Set(all.map(item => item.group))].map(group => ({ group, items: all.filter(item => item.group === group) }));
  }, [catalogue]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportRows = () => {
    const rows = result.rows.map(row => Object.fromEntries(result.columns.map(column => [column.title, column.type === 'status' ? STATUS[row[column.key]]?.label || MOVEMENT[row[column.key]]?.label || row[column.key] : formatCell(column.type, row[column.key])])));
    const totals = Object.fromEntries(result.columns.map((column, index) => [column.title, index === 0 ? 'Total' : column.key in result.totals ? formatCell(column.type, result.totals[column.key]) : '']));
    return [...rows, totals];
  };
  const metaRows = () => [
    ...(uses('dates') ? [{ label: 'Period', value: `${filters.fromDate} to ${filters.toDate}` }] : []),
    { label: 'Supplier', value: supplierOptions.find(option => option.value === filters.supplierId)?.label || 'All' },
    ...(filters.status ? [{ label: 'Status', value: STATUS[filters.status]?.label || filters.status }] : []),
    ...(uses('product') && filters.search ? [{ label: 'Product', value: filters.search }] : []),
  ];
  const fileName = () => `${result.title.replace(/[^A-Za-z0-9]+/g, '_')}_${uses('dates') ? filters.toDate : todayText()}`;

  const changed = Object.entries(defaultFilters()).some(([name, value]) => filters[name] !== value) || !!searchText;
  const clearFilters = () => { setCustomDates(false); setSearchText(''); setFilters(defaultFilters()); };
  const reportItems = groups.flatMap(({ items }) => items);
  const reportOptions = reportItems.map(item => ({ value: item.key, label: item.title, sub: item.group }));
  const chooseReport = value => { const item = reportItems.find(report => report.key === value); if (item) choose(item); };
  const period = customDates ? CUSTOM_PERIOD : periodOf(filters.fromDate, filters.toDate);
  const choosePeriod = value => {
    const range = periods().find(item => item.label === value);
    setCustomDates(!range);
    if (range) setFilters(current => ({ ...current, fromDate: range.fromDate, toDate: range.toDate }));
  };

  return (
    <Screen title="Purchase Reports" subtitle="Registers, pending items and purchase analysis">
      <View dataSet={{ purchaseReports: true }} style={local.body}>
          {meta ? (
            <>
              <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
              <View style={local.bar}>
                <Select label="Report" value={key} options={reportOptions} onChange={chooseReport} style={[local.filter, { flexBasis: 240 }]} />
                {uses('dates') ? <Select label="Period" value={period} options={periodOptions()} onChange={choosePeriod} style={local.filter} /> : null}
                {uses('dates') && period === CUSTOM_PERIOD ? <DateField inline label="From date" value={filters.fromDate} onChange={value => set('fromDate', value)} style={local.filter} /> : null}
                {uses('dates') && period === CUSTOM_PERIOD ? <DateField inline label="To date" value={filters.toDate} onChange={value => set('toDate', value)} style={local.filter} /> : null}
                {uses('supplier') ? <Select label="Supplier" value={filters.supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={value => set('supplierId', value)} style={[local.filter, { flexBasis: 200 }]} /> : null}
                {STATUS_OPTIONS[key] ? <Select label="Status" value={filters.status} options={STATUS_OPTIONS[key].map(value => ({ value, label: STATUS[value]?.label || value }))} placeholder="All" allowClear onChange={value => set('status', value)} style={local.filter} /> : null}
                {uses('product') ? <Field label="Product" value={searchText} onChangeText={setSearchText} placeholder="Name, code or barcode" hint={searchText.trim() && searchText.trim().length < 3 ? 'Type at least 3 letters' : null} style={[local.filter, { flexBasis: 210 }]} /> : null}
                {uses('product') && categories.length ? <Select label="Category" value={filters.categoryId} options={categories} placeholder="All" allowClear onChange={value => set('categoryId', value)} style={local.filter} /> : null}
                {uses('product') && brands.length ? <Select label="Brand" value={filters.brandId} options={brands} placeholder="All" allowClear onChange={value => set('brandId', value)} style={local.filter} /> : null}
              </View>
              <View style={local.head}>
                <Text style={[styles.hint, { flex: 1, minWidth: 220 }]}>{loading && result ? 'Updating…' : meta.description}</Text>
                {changed ? <TouchableOpacity accessibilityRole="button" onPress={clearFilters}><Text style={local.clear}>Clear filters</Text></TouchableOpacity> : null}
                <Btn label="Excel" icon="microsoft-excel" kind="secondary" disabled={!result?.rows?.length} onPress={() => exportToCSV(exportRows(), null, fileName(), store.name, result.title, metaRows())} />
                <Btn label="PDF" icon="file-pdf-box" kind="secondary" disabled={!result?.rows?.length} onPress={() => exportToPDF(exportRows(), null, fileName(), result.title, store.name, metaRows())} />
              </View>
              </ScrollView>
              {loading && !result ? <ActivityIndicator color={C.primary} style={{ margin: 30 }} /> : null}
              {result ? (
                <>
                  <Table scrollRows fixedSummary rows={result.rows} keyOf={(_row, index) => String(index)} empty={uses('dates') ? 'No records for this period. Try another period or change the filters above.' : 'No records for these filters.'}
                    columns={result.columns.map((column, index) => {
                      const numeric = ['money', 'qty', 'percent'].includes(column.type), wide = ['product', 'supplier', 'particulars', 'section'].includes(column.key);
                      return {
                        key: column.key, title: column.title, align: numeric ? 'right' : 'left',
                        flex: wide ? 1.8 : 1, minWidth: wide ? 150 : column.type === 'money' ? 96 : column.type === 'date' ? 86 : column.type === 'qty' || column.type === 'percent' ? 64 : 92,
                        // The first column, the product or supplier and the totalled amounts stay in the row;
                        // other columns fold under it on a narrow screen, the last ones first.
                        keep: index === 0 || ['product', 'supplier'].includes(column.key), priority: column.total ? index - 100 : index,
                        render: row => (column.type === 'status' ? (MOVEMENT[row[column.key]] ? <View style={[local.pill, { backgroundColor: MOVEMENT[row[column.key]].background }]}><Text style={{ color: MOVEMENT[row[column.key]].color, fontFamily: Fonts.FigtreeSemiBold, fontSize: 12 }}>{MOVEMENT[row[column.key]].label}</Text></View> : <Badge status={row[column.key]} />)
                          : <Text style={[styles.cell, column.type === 'money' && Number(row[column.key]) < 0 && { color: C.danger }]} numberOfLines={2}>{formatCell(column.type, row[column.key])}</Text>),
                      };
                    })}
                    summary={column => (column.key === result.columns[0]?.key ? `Total (${result.rows.length})` : column.key in result.totals ? formatCell(result.columns.find(item => item.key === column.key)?.type, result.totals[column.key]) : null)} />
                  {result.truncated ? <Text style={styles.warn}>Only the first 5,000 rows are shown. Narrow the filters.</Text> : null}
                  {result.note ? <Text style={styles.hint}>{result.note}</Text> : null}
                </>
              ) : null}
            </>
          ) : <Empty icon="chart-box-outline" text="Loading reports…" />}
      </View>
    </Screen>
  );
}

const local = StyleSheet.create({
  body: { flex: 1, minHeight: 0, gap: 10, paddingHorizontal: 18, paddingBottom: 12 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 12 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  clear: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: C.primary },
  filter: { flexBasis: 170, flexGrow: 0, marginBottom: 0 },
  pill: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
});
