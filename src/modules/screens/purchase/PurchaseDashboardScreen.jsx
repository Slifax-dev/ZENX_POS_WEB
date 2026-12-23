import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from '../../native';
import {  useFocusEffect, useNavigation  } from '../../browser'
import { Icon } from '../../browser'
import { Fonts } from '../../browser'
import { money, PURCHASE, qty, usePurchaseApi } from '../../purchase/api';
import { Btn, C, Card, Screen, Table, toastError, useCanOpen } from '../../purchase/ui';
import { ChartCard, MonthlyBars, PoStatusDonut, StockHealthDonut, SupplierBars } from '../../purchase/charts';

const SCREEN_OF = {
  'POs to approve': 'PurchaseOrderScreen', 'Open POs (awaiting goods)': 'PurchaseOrderScreen', 'GRNs not posted': 'GrnScreen',
  'GRNs pending invoice': 'GrnScreen', 'Invoices not posted': 'PurchaseInvoiceScreen',
};

// Purchase home: what needs attention, and products below their minimum stock.
export default function PurchaseDashboardScreen() {
  const api = usePurchaseApi();
  const navigation = useNavigation();
  const canOpen = useCanOpen();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get(PURCHASE.dashboard)); }
    catch (error) { toastError('Purchase dashboard', error, 'Could not load the dashboard.'); }
    finally { setLoading(false); }
  }, [api]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const cards = data?.cards || {};
  const go = (screen, params) => navigation.navigate(screen, { ...params, at: Date.now() });
  const allTiles = [
    { label: 'POs to approve', value: cards.poPendingApproval, icon: 'clipboard-clock-outline', color: 'var(--module-warning)', onPress: () => go('PurchaseOrderScreen', { status: 'draft,pending_approval' }) },
    { label: 'Open POs (awaiting goods)', value: cards.poOpen, icon: 'truck-delivery-outline', color: 'var(--module-link)', onPress: () => go('PurchaseOrderScreen', { status: 'approved,partially_received' }) },
    { label: 'GRNs not posted', value: cards.grnDraft, icon: 'package-variant', color: 'var(--text-color)', onPress: () => go('GrnScreen', { status: 'draft' }) },
    { label: 'GRNs pending invoice', value: cards.grnPendingInvoice, icon: 'file-clock-outline', color: 'var(--module-link)', onPress: () => go('GrnScreen', { pendingInvoice: true }) },
    { label: 'Invoices not posted', value: cards.invoiceDraft, icon: 'file-document-edit-outline', color: 'var(--text-color)', onPress: () => go('PurchaseInvoiceScreen', { status: 'draft' }) },
    { label: 'Returns awaiting debit note', value: cards.prnPendingDebitNote, icon: 'keyboard-return', color: 'var(--module-danger)', onPress: () => go('PurchaseNotesScreen', { type: 'debit' }), screen: 'PurchaseNotesScreen' },
  ];
  const tiles = allTiles.filter(tile => canOpen(tile.screen || SCREEN_OF[tile.label]));

  return (
    <Screen title="Purchase" subtitle="Purchase overview and products to reorder"
      right={<View style={{ flexDirection: 'row', gap: 8 }}>
        {canOpen('PurchaseAnalyticsScreen') ? <Btn label="Analytics" icon="chart-box-outline" kind="secondary" onPress={() => go('PurchaseAnalyticsScreen')} /> : null}
        {canOpen('PurchaseOrderScreen', 'add') ? <Btn label="Auto PO" icon="auto-fix" kind="secondary" onPress={() => go('PurchaseOrderScreen', { open: 'auto' })} /> : null}
        {canOpen('PurchaseOrderScreen', 'add') ? <Btn label="New PO" icon="plus" onPress={() => go('PurchaseOrderScreen', { open: 'new' })} /> : null}
        {canOpen('GrnScreen', 'add') ? <Btn label="Goods Receipt Note (GRN)" icon="package-down" kind="secondary" onPress={() => go('GrnScreen', { open: 'new' })} /> : null}
      </View>}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={load} />}>
        {canOpen('PurchaseInvoiceScreen') ? <View style={styles.month}>
          <Icon name="cart-arrow-down" size={26} color={C.white} />
          <View style={{ flex: 1 }}>
            <Text style={styles.monthLabel}>Purchases this month (posted invoices)</Text>
            <Text style={styles.monthValue}>{money(cards.monthPurchaseAmount)}</Text>
          </View>
          <Text style={styles.monthCount}>{cards.monthInvoiceCount || 0} invoice{cards.monthInvoiceCount === 1 ? '' : 's'}</Text>
        </View> : null}
        <View style={styles.tiles}>
          {tiles.map(tile => (
            <TouchableOpacity key={tile.label} onPress={tile.onPress} style={styles.tile} activeOpacity={0.85}>
              <Icon name={tile.icon} size={24} color={tile.color} />
              <Text style={[styles.tileValue, { color: tile.color }]}>{tile.value ?? '—'}</Text>
              <Text style={styles.tileLabel}>{tile.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {data?.charts ? (
          <>
            <View style={styles.chartRow}>
              <ChartCard title="Purchases by month" subtitle={canOpen('PurchaseInvoiceScreen') ? 'Ordered and invoiced, last 6 months' : 'Purchase order value, last 6 months'} icon="chart-bar" style={{ flex: 1.7 }}>
                <MonthlyBars data={data.charts.monthly} showInvoiced={canOpen('PurchaseInvoiceScreen')} />
              </ChartCard>
              <ChartCard title="Purchase orders" subtitle="By status · tap a slice" icon="chart-donut" style={{ flex: 1 }}>
                <PoStatusDonut data={data.charts.poStatus} />
              </ChartCard>
            </View>
            <View style={styles.chartRow}>
              <ChartCard title="Top suppliers" subtitle="By order value, last 90 days" icon="trophy-outline" style={{ flex: 1.3 }}>
                <SupplierBars data={data.charts.topSuppliers} />
              </ChartCard>
              <ChartCard title="Stock health" subtitle="Products with reorder settings" icon="heart-pulse" style={{ flex: 1 }}>
                <StockHealthDonut data={data.charts.stockHealth} />
              </ChartCard>
            </View>
          </>
        ) : null}
        <Card title={`Below minimum stock${data ? ` (${data.lowStockTotal})` : ''}`}
          right={canOpen('PurchaseOrderScreen', 'add') && <Btn small label="Reorder with Auto PO" icon="auto-fix" kind="secondary" onPress={() => go('PurchaseOrderScreen', { open: 'auto', method: 'mbq' })} />}>
          <Text style={styles.hint}>Net Stock here is the available stock on the shelf now. Set minimum and maximum stock in Supplier Masters → Product reorder settings.</Text>
          <View>
            <Table loading={loading && !data} rows={data?.lowStock || []} keyOf={row => String(row.variantId)} empty="No product is below its minimum stock."
              columns={[
                { key: 'product', title: 'Product', flex: 3, render: row => <View><Text style={styles.cellStrong}>{row.productName}</Text><Text style={styles.cellSub}>{row.productCode} · {row.packSize}</Text></View> },
                { key: 'supplier', title: 'Preferred supplier', flex: 2, render: row => row.supplierName },
                { key: 'netStock', title: 'Net stock', align: 'right', render: row => <Text style={[styles.cellStrong, { color: C.danger }]}>{qty(row.netStock)}</Text> },
                { key: 'minStock', title: 'Minimum', align: 'right', render: row => qty(row.minStock) },
                { key: 'maxStock', title: 'Maximum', align: 'right', render: row => qty(row.maxStock) },
                { key: 'pendingPo', title: 'On order', align: 'right', render: row => qty(row.pendingPo) },
              ]} />
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chartRow: { flexDirection: 'row', gap: 14, alignItems: 'stretch' },
  content: { padding: 18, paddingTop: 4, gap: 14 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: 'var(--blue)', borderRadius: 12, padding: 16 },
  monthLabel: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: C.white },
  monthValue: { fontFamily: Fonts.FigtreeBold, fontSize: 24, color: C.white, marginTop: 2 },
  monthCount: { fontFamily: Fonts.FigtreeMedium, fontSize: 14, color: C.white },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: 170, backgroundColor: 'var(--dropdown-bg)', borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, gap: 4 },
  tileValue: { fontFamily: Fonts.FigtreeBold, fontSize: 26 },
  tileLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  hint: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.muted, marginBottom: 8 },
  cellStrong: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: C.text },
  cellSub: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: C.muted },
});
