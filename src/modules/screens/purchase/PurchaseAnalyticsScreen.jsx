import '../../components/reports.css'
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from '../../native';
import {  useFocusEffect  } from '../../browser'
import { Icon } from '../../browser'
import { Fonts } from '../../browser'
import { money, PURCHASE, STATUS, usePurchaseApi } from '../../purchase/api';
import { C, Screen, toastError } from '../../purchase/ui';
import { AgeingBars, ChartCard, modeLabel, PayableBars, PoStatusDonut, SharePie, shortMoney, SupplierCompare, TrendArea } from '../../purchase/charts';

// Periods are named; the server turns them into dates on the store calendar.
const PERIODS = [
  { value: 'this_month', label: 'This month' }, { value: 'last_30', label: '30 days' }, { value: 'last_90', label: '90 days' },
  { value: 'last_180', label: '6 months' }, { value: 'this_fy', label: 'This financial year' },
];
const GST_LABEL = { registered: 'Registered', composition: 'Composition', unregistered: 'Unregistered' };
const TREND = [{ key: 'ordered', label: 'Ordered', color: 'var(--module-link)' }, { key: 'invoiced', label: 'Billed', color: 'var(--module-warning)' }, { key: 'paid', label: 'Paid', color: 'var(--module-success)' }];
const qtyText = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

// Charts on purchase orders, suppliers and supplier bills.
export default function PurchaseAnalyticsScreen() {
  const api = usePurchaseApi();
  const [period, setPeriod] = useState('last_90');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (value = period) => {
    setLoading(true);
    try { setData(await api.get(PURCHASE.analytics, { period: value })); }
    catch (error) { toastError('Purchase analytics', error, 'Could not load the charts.'); }
    finally { setLoading(false); }
  }, [api, period]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const choose = value => { if (value !== period) { setPeriod(value); setData(null); } };

  const k = data?.kpis || {};
  const bills = data?.bills || {};
  const payables = data?.payables || {};
  const fulfilment = data?.fulfilment || {received:0,pending:0,shortClosed:0};
  const ordered = fulfilment ? fulfilment.received + fulfilment.pending + fulfilment.shortClosed : 0;
  const kpis = [
    { label: 'Ordered', value: money(k.ordered), sub: `${k.orderCount || 0} purchase order${k.orderCount === 1 ? '' : 's'}`, icon: 'clipboard-list-outline', color: 'var(--module-link)', tint: 'var(--module-field)' },
    { label: 'Average PO value', value: money(k.averageOrder), sub: `${k.suppliersOrdered || 0} supplier${k.suppliersOrdered === 1 ? '' : 's'} ordered from`, icon: 'scale-balance', color: 'var(--module-link)', tint: 'var(--module-field)' },
    { label: 'Supplier bills', value: money(k.invoiced), sub: `${k.invoiceCount || 0} invoice${k.invoiceCount === 1 ? '' : 's'} posted`, icon: 'file-document-outline', color: 'var(--module-link)', tint: 'var(--module-field)' },
    { label: 'Paid to suppliers', value: money(k.paid), sub: 'Payments in this period', icon: 'cash-check', color: 'var(--module-success)', tint: 'var(--module-field)' },
    { label: 'Payable now', value: money(payables?.balance), sub: payables?.overdue > 0 ? `${money(payables.overdue)} overdue` : 'Nothing overdue', subColor: payables?.overdue > 0 ? 'var(--module-danger)' : undefined, icon: 'cash-clock', color: 'var(--module-warning)', tint: 'var(--module-field)' },
    { label: 'Active suppliers', value: String(k.activeSuppliers ?? 0), sub: 'In Supplier Masters', icon: 'account-group-outline', color: 'var(--module-danger)', tint: 'var(--module-field)' },
  ];

  return (
    <Screen title="Purchase Analytics" subtitle={data ? `${data.from} to ${data.to}` : 'Purchase orders, suppliers and supplier bills'}>
      <ScrollView dataSet={{ analytics: true }} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={() => load()} />}>
        <View style={styles.periods}>
          {PERIODS.map(item => (
            <TouchableOpacity key={item.value} onPress={() => choose(item.value)} activeOpacity={0.85} style={[styles.period, period === item.value && styles.periodOn]}>
              <Text style={[styles.periodText, period === item.value && styles.periodTextOn]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
          <button className="retail-button" disabled={loading} onClick={() => load()}>Refresh</button>
        </View>
        {!data ? <Text style={styles.loading}>{loading ? 'Loading charts…' : 'Could not load the charts. Select Refresh to try again.'}</Text> : (
          <>
            <View style={styles.kpis}>
              {kpis.map(item => (
                <View key={item.label} style={styles.kpi}>
                  <View style={[styles.kpiIcon, { backgroundColor: item.tint }]}><Icon name={item.icon} size={20} color={item.color} /></View>
                  <Text style={styles.kpiLabel}>{item.label}</Text>
                  <Text style={[styles.kpiValue, { color: item.color }]} numberOfLines={1} adjustsFontSizeToFit>{item.value}</Text>
                  <Text style={[styles.kpiSub, item.subColor && { color: item.subColor }]} numberOfLines={1}>{item.sub}</Text>
                </View>
              ))}
            </View>

            <View dataSet={{ chartRow: true }} style={styles.row}>
              <ChartCard title="Purchase trend" subtitle="Ordered, billed and paid · last 12 months · tap a month" icon="chart-areaspline" style={{ flex: 1.8 }}>
                <TrendArea data={data.trend} series={TREND} />
              </ChartCard>
              <ChartCard title="Purchase orders" subtitle="By status · tap a slice" icon="chart-donut" style={{ flex: 1 }}>
                <PoStatusDonut data={data.poStatus} />
              </ChartCard>
            </View>

            <View dataSet={{ chartRow: true }} style={styles.row}>
              <ChartCard title="Supplier share" subtitle="Order value by supplier" icon="chart-pie" style={{ flex: 1 }}>
                <SharePie data={(data.supplierShare || []).map(row => ({ label: row.name, value: row.amount }))} empty="No orders in this period." />
              </ChartCard>
              <ChartCard title="Category share" subtitle="Order value by product category" icon="shape-outline" style={{ flex: 1 }}>
                <SharePie donut data={(data.categoryShare || []).map(row => ({ label: row.name, value: row.amount }))} empty="No orders in this period." emptyIcon="shape-outline" centre={{ value: shortMoney(k.ordered), label: 'ordered' }} />
              </ChartCard>
            </View>

            <View dataSet={{ chartRow: true }} style={styles.row}>
              <ChartCard title="Supplier bills" subtitle={`${bills.count} invoice${bills.count === 1 ? '' : 's'} · ${bills.paidCount} paid · ${bills.partCount} part paid · ${bills.unpaidCount} unpaid`} icon="file-document-multiple-outline" style={{ flex: 1 }}>
                <SharePie donut below radius={80} empty="No supplier bills in this period." emptyIcon="file-document-outline"
                  centre={{ value: `${bills.paid + bills.due + bills.overdue ? Math.round((bills.paid / (bills.paid + bills.due + bills.overdue)) * 100) : 0}%`, label: 'settled' }}
                  data={[
                    { label: 'Paid / adjusted', value: bills.paid, color: 'var(--module-success)' },
                    { label: 'Due (not yet due)', value: bills.due, color: 'var(--module-link)' },
                    { label: `Overdue (${bills.overdueCount})`, value: bills.overdue, color: 'var(--module-danger)' },
                  ]} />
              </ChartCard>
              <ChartCard title="Order fulfilment" subtitle="Quantity on POs in this period" icon="truck-check-outline" style={{ flex: 1 }}>
                <SharePie donut below radius={80} format={qtyText} empty="No orders in this period." emptyIcon="truck-outline"
                  centre={{ value: `${ordered ? Math.round((fulfilment.received / ordered) * 100) : 0}%`, label: 'received' }}
                  data={[
                    { label: 'Received', value: fulfilment.received, color: 'var(--module-success)' },
                    { label: 'Still to come', value: fulfilment.pending, color: 'var(--module-warning)' },
                    { label: 'Short closed', value: fulfilment.shortClosed, color: 'var(--module-link)' },
                  ]} />
              </ChartCard>
              <ChartCard title="Payment modes" subtitle="Supplier payments in this period" icon="credit-card-outline" style={{ flex: 1 }}>
                <SharePie below radius={80} empty="No supplier payments in this period." emptyIcon="credit-card-outline"
                  data={(data.paymentModes || []).map(row => ({ label: `${modeLabel(row.mode)} (${row.count})`, value: row.amount }))} />
              </ChartCard>
            </View>

            <View dataSet={{ chartRow: true }} style={styles.row}>
              <ChartCard title="Top suppliers" subtitle="Ordered, billed and paid in this period" icon="trophy-outline" style={{ flex: 1.4 }}>
                <SupplierCompare data={data.topSuppliers} />
              </ChartCard>
              <ChartCard title="Payables ageing" subtitle="What is owed today, by days past due" icon="calendar-clock" style={{ flex: 1 }}>
                <AgeingBars data={payables.ageing} />
              </ChartCard>
            </View>

            <View dataSet={{ chartRow: true }} style={styles.row}>
              <ChartCard title="Biggest payables" subtitle="Suppliers owed the most today" icon="cash-clock" style={{ flex: 1.4 }}>
                <PayableBars data={payables.topSuppliers} />
              </ChartCard>
              <ChartCard title="Suppliers by GST registration" subtitle="Active suppliers" icon="card-account-details-outline" style={{ flex: 1 }}>
                <SharePie donut format={value => String(value)} empty="No suppliers yet." emptyIcon="account-group-outline" centre={{ value: String(k.activeSuppliers ?? 0), label: 'suppliers' }}
                  data={(data.supplierMix || []).map(row => ({ label: GST_LABEL[row.type] || STATUS[row.type]?.label || row.type, value: row.count }))} />
              </ChartCard>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingTop: 4, gap: 14 },
  periods: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  period: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: C.border, backgroundColor: 'var(--dropdown-bg)' },
  periodOn: { backgroundColor: 'var(--blue)', borderColor: 'var(--blue)' },
  periodText: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  periodTextOn: { color: C.white, fontFamily: Fonts.FigtreeSemiBold },
  loading: { fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.muted, textAlign: 'center', paddingVertical: 60 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpi: { flexGrow: 1, flexBasis: 180, backgroundColor: 'var(--dropdown-bg)', borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, gap: 3 },
  kpiIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  kpiLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  kpiValue: { fontFamily: Fonts.FigtreeBold, fontSize: 22 },
  kpiSub: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.muted },
  row: { flexDirection: 'row', gap: 14, alignItems: 'stretch' },
});
