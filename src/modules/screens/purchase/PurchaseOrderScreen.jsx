import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, useWindowDimensions, View } from '../../native';
import {  useSafeAreaInsets  } from '../../browser'
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import { Icon } from '../../browser'
import { basicCostOf, costPriceOf, daysBefore, editLine, lineExtras, lineValue, money, PURCHASE, qty, round2, STATUS, sumValues, todayText, toNumber, unitsOf, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { discViewColumn, inputColumn, productColumn, qtyColumn, qtyViewColumn, rateColumn, removeColumn } from '../../purchase/lineColumns';
import { purchaseOrderHtml, sharePdf } from '../../purchase/documents';
import { backFromView, Badge, Btn, C, Card, CellInput, Choice, DateField, Field, Info, purchaseListStyles as listStyles, PurchaseProductEntry, PurchaseViewSection, purchaseViewStyles as orderViewStyles, ReasonModal, Screen, Select, styles, supplierGstinColumn, Table, toastError, toastOk, Toolbar, Totals, useSupplierOptions, usePurchaseBack, useCanOpen, usePurchaseEntryFocus } from '../../purchase/ui';
import { AiButton } from '../../browser'
import { useAiApi, useAiEnabled } from '../../ai/api';

const STATUSES = [
  { value: '', label: 'All' }, { value: 'draft,pending_approval', label: 'Draft' },
  { value: 'approved,partially_received', label: 'Open' }, { value: 'received', label: 'Received' }, { value: 'closed,cancelled', label: 'Closed / cancelled' },
];
const TYPE_LABEL = { manual: 'Manual', avg_sales: 'Auto · avg sales', mbq: 'Auto · min/max', forecast: 'Auto · AI forecast' };

function OrderList({ initialStatus, onOpen, onNew, onAuto }) {
  const api = usePurchaseApi();
  const { suppliers, options: supplierOptions } = useSupplierOptions();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(initialStatus || '');
  const [supplierId, setSupplierId] = useState(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  useEffect(() => { setStatus(initialStatus || ''); }, [initialStatus]);
  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.orders, { page, search: query, status, ...(supplierId ? { supplierId } : {}) });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
    } catch (error) { toastError('Purchase orders', error, 'Could not load purchase orders.'); }
    finally { setLoading(false); }
  }, [api, query, status, supplierId]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  return (
    <View style={listStyles.screen}>
      <Toolbar style={listStyles.toolbar} search={search} onSearch={text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); }} placeholder="PO number or reference"
        statuses={STATUSES} status={status} onStatus={value => setStatus(value)}
        extra={<>
          <Select value={supplierId} options={supplierOptions} placeholder="All suppliers" allowClear onChange={setSupplierId} style={listStyles.supplierFilter} />
          <Btn label="Auto PO" icon="auto-fix" kind="secondary" onPress={onAuto} />
        </>}
        onNew={onNew} newLabel="New PO" />
      <View style={listStyles.table}>
        <Table virtualized numbered="Sl No" rows={rows} loading={loading && !rows.length} onRowPress={row => onOpen(row.id)} empty="No purchase orders."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'number', title: 'PO No', width: 100, keep: true, render: row => <Text numberOfLines={2} style={styles.cellStrong}>{row.number}</Text> },
            { key: 'date', title: 'PO date', width: 90, priority: 3 },
            { key: 'supplier', title: 'Supplier', minWidth: 110, flex: 2, keep: true, render: row => (
              <View>
                <Text numberOfLines={2} style={styles.cell}>{row.supplierName || row.supplier?.name || '—'}</Text>
                {row.referenceNo ? <Text numberOfLines={1} style={styles.cellSub}>Ref {row.referenceNo}</Text> : null}
              </View>
            ) },
            supplierGstinColumn(suppliers),
            { key: 'type', title: 'Type', minWidth: 116, priority: 6, render: row => TYPE_LABEL[row.poType] || row.poType },
            { key: 'expectedDate', title: 'Delivery date', width: 96, priority: 5 },
            { key: 'qty', title: 'Qty', width: 52, align: 'right', priority: 4, render: row => qty(row.totalQty) },
            { key: 'net', title: 'Amount', width: 100, align: 'right', priority: 2, render: row => <Text style={styles.cellStrong}>{money(row.netAmount)}</Text> },
            { key: 'status', title: 'Status', width: 138, align: 'center', priority: 0, render: row => <View><Badge status={row.status} /></View> },
          ]} />
      </View>
    </View>
  );
}

const blankLine = product => {
  const line = {
    key: `${product.variantId}-${Date.now()}`, id: null, variantId: product.variantId, variantCode: product.variantCode, productName: product.productName, productCode: product.productCode, packSize: product.packSize, hsn: product.hsn, eanCode: product.eanCode, baseUnit: product.baseUnit,
    qty: String(product.caseQty > 1 ? product.caseQty : 1), freeQty: '0', rate: String(product.rate ?? 0), discountPercent: '0', taxPercent: product.taxPercent, receivedQty: 0, purchaseUnit: product.purchaseUnit, caseQty: product.caseQty
  };
  return { ...line, ...lineExtras(line, line.qty) };
}

// New PO, draft edit, or (admin) amendment of an approved PO.
function OrderEditor({ order, onDone, onCancel }) {
  const { top } = useSafeAreaInsets();
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { suppliers, options } = useSupplierOptions();
  const supplierOptions = options.map((option, index) => ({
    ...option,
    trailingText: `Credit: ${suppliers[index].creditDays ?? 0}d`,
  }));
  const amend = !!order && ['approved', 'partially_received'].includes(order.status);
  const [head, setHead] = useState(() => ({
    supplierId: order?.supplier ? String(order.supplier.id) : null, date: order?.date || todayText(), expectedDate: order?.expectedDate || '',
    creditDays: String(order?.creditDays ?? 0), referenceNo: order?.referenceNo || '', remarks: order?.remarks || '',
  }));
  const [lines, setLines] = useState(() => (order?.lines || []).map(line => ({ ...line, key: String(line.id), qty: String(line.qty), freeQty: String(line.freeQty), rate: String(line.rate), discountPercent: String(line.discountPercent), ...lineExtras(line, line.qty) })));
  const [busy, setBusy] = useState('');
  const [amending, setAmending] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [stagedLine, setStagedLine] = useState(null);
  const [editingCell, setEditingCell] = useState(false);
  const [editingEntry, setEditingEntry] = usePurchaseEntryFocus();
  const [editableRowKey, setEditableRowKey] = useState(null);
  const set = (key, value) => setHead(current => ({ ...current, [key]: value }));
  const setLine = (key, field, value) => setLines(current => current.map(line => (line.key === key ? editLine(line, field, value, 'qty') : line)));
  const edit = (line, field, value) => setLine(line.key, field, value);
  const changeEditableRow = key => {
    if (key === editableRowKey) return;
    if (editingCell) {
      Keyboard.dismiss();
      setEditingCell(false);
    }
    setEditableRowKey(key);
  };
  const addStagedLine = () => {
    if (!stagedLine) return;
    if (toNumber(stagedLine.qty) <= 0) {
      toastError('Purchase order', null, 'Quantity must be more than 0.');
      return;
    }
    setLines(current => current.some(line => String(line.variantId) === String(stagedLine.variantId)) ? current : [...current, stagedLine]);
    setStagedLine(null);
  };
  const lineFields = [
    ...(stagedLine?.purchaseUnit ? [['units', stagedLine.purchaseUnit]] : []),
    ['qty', stagedLine?.purchaseUnit ? stagedLine.baseUnit || 'Base qty' : 'Qty'],
    ['freeQty', 'Free'],
    ['rate', 'Basic Cost'],
    ['cost', 'Cost Price'],
    ['discountPercent', 'Disc %'],
  ];
  const values = lines.map(line => lineValue(line));
  const totals = sumValues(values);
  const selectedSupplier = suppliers.find(item => String(item.id) === head.supplierId);
  const supplierGst = selectedSupplier?.gstin?.trim();
  const detailsTitle = order ? `${amend ? 'Amend' : 'Edit'} ${order.number}` : 'Order Details';
  const supplierName = selectedSupplier?.name || order?.supplier?.name;
  const collapsedTitle = supplierName && supplierGst ? `${supplierName} · ${supplierGst}` : supplierName;
  const detailsSummary = !detailsOpen && supplierName ? [
    { label: 'PO Date:', value: head.date },
    { label: 'Delivery date:', value: head.expectedDate },
    { label: 'Reference:', value: head.referenceNo.trim() },
  ].filter(item => item.value) : [];
  const pickSupplier = value => {
    const supplier = suppliers.find(item => String(item.id) === String(value));
    if (value !== head.supplierId) setStagedLine(null);
    setHead(current => ({ ...current, supplierId: value, creditDays: String(supplier?.creditDays ?? 0) }));
  };
  const body = action => ({
    supplierId: head.supplierId, date: head.date, expectedDate: head.expectedDate || null, creditDays: Math.round(toNumber(head.creditDays)), referenceNo: head.referenceNo, remarks: head.remarks,
    poType: order?.poType || 'manual', action,
    lines: lines.map(line => ({ id: line.id ? String(line.id) : null, variantId: String(line.variantId), qty: toNumber(line.qty), freeQty: toNumber(line.freeQty), rate: toNumber(line.rate), discountPercent: toNumber(line.discountPercent), suggestedQty: line.suggestedQty ?? null, reason: line.reason ?? null, purchaseUnit: line.purchaseUnit || null, caseQty: toNumber(line.caseQty) > 0 ? toNumber(line.caseQty) : 1 })),
  });
  const save = async (action, amendReason) => {
    if (!head.supplierId) { toastError('Purchase order', null, 'Select a supplier.'); return; }
    if (!lines.length) { toastError('Purchase order', null, 'Add at least one product.'); return; }
    const bad = lines.find(line => toNumber(line.qty) <= 0);
    if (bad) { toastError('Purchase order', null, `${bad.productName}: quantity must be more than 0.`); return; }
    setBusy(action);
    try {
      const response = await api.post(order ? PURCHASE.order(order.id) : PURCHASE.orders, { ...body(action), ...(amendReason ? { amendReason } : {}) });
      toastOk('Purchase order', `${response.data.number} ${action === 'approve' ? 'approved' : 'saved'}.`);
      onDone(response.data.id);
    } catch (error) { toastError('Purchase order', error, 'Could not save.'); }
    finally { setBusy(''); setAmending(false); }
  }
  return (
    <KeyboardAvoidingView style={editorStyles.editor} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onTouchEnd={() => changeEditableRow(null)}>
      <View style={editorStyles.content}>
        <View style={[editorStyles.details, (editingCell || editingEntry) && editorStyles.hiddenWhileEditing]}>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }}
            onPress={() => setDetailsOpen(open => !open)} style={editorStyles.detailsToggle}>
            <Icon name="clipboard-text-outline" size={16} color={C.primary} />
            <View style={editorStyles.detailsHeading}>
              <Text numberOfLines={1} style={[styles.cardTitle, editorStyles.detailsTitle, detailsSummary.length ? editorStyles.summaryTitle : null]}>
                {detailsOpen ? detailsTitle : collapsedTitle || detailsTitle}
              </Text>
              {detailsSummary.length ? (
                <View style={editorStyles.summary}>
                  {detailsSummary.map(({ label, value }) => (
                    <Text key={label} numberOfLines={1} style={[styles.cellSub, editorStyles.summaryText]}>
                      <Text style={editorStyles.summaryLabel}>{label}</Text>{'  '}{value}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
            {order ? <Badge status={order.status} /> : null}
            <Icon name={detailsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
          </TouchableOpacity>
          {detailsOpen ? (
            <>
              {amend ? <Text style={[styles.warn, { marginBottom: 10 }]}>This PO is approved. Changes are saved as a new version with your reason. Quantities cannot go below what was already received.</Text> : null}
              <View style={editorStyles.fields}>
                <Select label="Supplier" placeholder="Select supplier" required value={head.supplierId} options={supplierOptions}
                  selectedDetail={supplierGst}
                  onChange={pickSupplier} disabled={amend} style={[editorStyles.field, editorStyles.supplier]} triggerStyle={editorStyles.supplierTrigger} />
                <View style={editorStyles.datePair}>
                  <DateField label="PO Date" required value={head.date} onChange={value => set('date', value)} style={editorStyles.date} />
                  <DateField label="Delivery Date" value={head.expectedDate} onChange={value => set('expectedDate', value)} allowFuture allowClear style={editorStyles.date} />
                </View>
                <Field label="Reference" placeholder="Quotation / ref." value={head.referenceNo} onChangeText={value => set('referenceNo', value)} style={[editorStyles.field, editorStyles.reference]} maxLength={100} />
                <Field label="Remarks" placeholder="Add a note" value={head.remarks} onChangeText={value => set('remarks', value)} multiline maxLength={2000} style={[editorStyles.field, editorStyles.remarks]} inputStyle={editorStyles.remarksInput} />
              </View>
            </>
          ) : null}
        </View>
        <Card style={editorStyles.products}>
          <Table rows={lines} keyOf={line => line.key} numbered scrollRows scrollToNewRow onCellEditingChange={setEditingCell}
            editableRowKey={editableRowKey} onRowPress={line => changeEditableRow(line.key === editableRowKey ? null : line.key)}
            onTouchEnd={event => event.stopPropagation()} empty="No products yet."
            columns={[
              { ...productColumn({ showVariantDetails: true, facts: line => [line.reason, line.receivedQty ? `received ${qty(line.receivedQty)}` : null] }), width: 166 },
              { ...qtyColumn({ edit }), startRightGroup: true },
              inputColumn({ key: 'free', title: 'Free', value: line => line.freeQty, onChange: (line, value) => edit(line, 'freeQty', value), width: 56, priority: 99 }),
              rateColumn({ edit, inline: true }),
              inputColumn({ key: 'disc', title: 'Disc %', value: line => line.discountPercent, onChange: (line, value) => edit(line, 'discountPercent', value), width: 56 }),
              { key: 'gstPercent', title: 'GST %', width: 54, align: 'right', render: line => `${qty(line.taxPercent)}%` },
              { key: 'gstValue', title: 'GST Value', width: 84, align: 'right', render: (_line, index) => money(values[index].tax) },
              { key: 'taxable', title: 'Taxable Amount', width: 102, align: 'right', render: (_line, index) => money(values[index].taxable) },
              { key: 'amount', title: 'Amount', width: 108, align: 'right', keep: true, render: (_line, index) => <Text style={styles.cellStrong}>{money(values[index].total)}</Text> },
              removeColumn(line => setLines(current => current.filter(item => item.key !== line.key)), line => !(line.receivedQty > 0)),
            ]} />
          {lines.length && !editingCell && !editingEntry ? <>
            <Totals compact style={orderViewStyles.totals} rows={[['Taxable Amount', totals.taxable], ['GST', totals.tax], ['Round Off', totals.roundOff], ['Net Amount', totals.net, true]]} />
          </> : null}
        </Card>
        <View style={editingCell && editorStyles.hiddenWhileEditing}>
          <PurchaseProductEntry supplierId={head.supplierId} disabledHint="Select a supplier first" lines={lines} onInputFocusChange={setEditingEntry}
            useNumericKeypad keypadTopInset={top + 88}
            stagedLine={stagedLine} fields={lineFields} onPick={product => setStagedLine(blankLine(product))}
            onClear={() => setStagedLine(null)} onAdd={addStagedLine}
            onChange={(key, value) => setStagedLine(current => current ? editLine(current, key, value, 'qty') : current)} />
        </View>
      </View>
      <View style={[styles.actions, orderViewStyles.actions, (editingCell || editingEntry) && editorStyles.hiddenWhileEditing]}>
        <Btn label="Cancel" kind="secondary" onPress={onCancel} />
        {amend ? <Btn label="Save amendment" icon="content-save-edit-outline" busy={!!busy} onPress={() => setAmending(true)} /> : <>
          <Btn label="Save draft" kind="secondary" icon="content-save-outline" busy={busy === 'save'} disabled={!!busy} onPress={() => save('save')} />
          {isAdmin ? <Btn label="Save & approve" icon="check-decagram-outline" busy={busy === 'approve'} disabled={!!busy} onPress={() => save('approve')} /> : null}
        </>}
      </View>
      <ReasonModal visible={amending} title="Amend purchase order" message="Why is this approved PO changing?" confirmLabel="Save amendment" danger={false} onClose={() => setAmending(false)} onConfirm={reason => save('save', reason)} />
    </KeyboardAvoidingView>
  );
}
const editorStyles = StyleSheet.create({
  editor: { flex: 1 },
  hiddenWhileEditing: { display: 'none' },
  content: { flex: 1, minHeight: 0, paddingHorizontal: 14, paddingBottom: 4, gap: 10 },
  products: { flex: 1, minHeight: 0, paddingTop: 0, paddingHorizontal: 0, gap: 6, borderColor: 'var(--border-color)' },
  taxHint: { textAlign: 'right', paddingLeft: 12, paddingRight: 28 },
  details: { paddingHorizontal: 14, paddingBottom: 6, backgroundColor: 'var(--dropdown-bg)', borderRadius: 12, borderWidth: 1, borderColor: 'var(--border-color)' },
  detailsToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  detailsHeading: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  detailsTitle: { fontSize: 14 },
  summaryTitle: { maxWidth: '52%', flexShrink: 1 },
  summary: { flex: 1, minWidth: 0, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16 },
  summaryText: { minWidth: 0, flexShrink: 1, color: C.text },
  summaryLabel: { fontSize: 13 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8, paddingBottom: 6 },
  field: { marginBottom: 0 },
  supplier: { flexBasis: 244, flexGrow: 4, maxWidth: '100%' },
  supplierTrigger: { height: 42, paddingVertical: 2 },
  datePair: { flexDirection: 'row', flexBasis: 280, flexGrow: 1, maxWidth: '100%', gap: 8 },
  date: { flex: 1, minWidth: 0, marginBottom: 0 },
  reference: { flexBasis: 136, flexGrow: 1, maxWidth: '100%' },
  remarks: { flexBasis: 192, flexGrow: 4, maxWidth: '100%' },
  remarksInput: { minHeight: 42 },
});

function OrderView({ id, onEdit, onBack, onChanged }) {
  const api = usePurchaseApi();
  const canOpen = useCanOpen();
  const store = useStore();
  const isAdmin = useIsAdmin();
  const navigation = useNavigation();
  const { height } = useWindowDimensions();
  const [order, setOrder] = useState(null);

  const [busy, setBusy] = useState('');
  const [asking, setAsking] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const load = useCallback(async () => {
    try { setOrder(await api.get(PURCHASE.order(id))); }
    catch (error) { toastError('Purchase order', error, 'Could not load the PO.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  const act = async (action, reason) => {
    setBusy(action);
    try {
      const response = await api.post(PURCHASE.orderAction(id, action), reason ? { reason } : {});
      toastOk('Purchase order', `${response.data.number}: ${response.data.status.replace(/_/g, ' ')}.`);
      setAsking(null); await load(); onChanged();
    } catch (error) { toastError('Purchase order', error, 'Could not update the PO.'); }
    finally { setBusy(''); }
  };
  if (!order) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const t = order.totals, s = order.status, open = ['approved', 'partially_received'].includes(s);
  const draft = ['draft', 'pending_approval'].includes(s);
  const canReceive = open && canOpen('GrnScreen', 'add');
  const hasMoreActions = isAdmin && (draft || open);
  const taxRows = order.taxType === 'inter' ? [['IGST', t.igst]] : [['CGST', t.cgst], ['SGST', t.sgst]];
  const tableHeight = Math.min(380, Math.max(150, height * 0.45), 52 + Math.max(1, order.lines.length) * 65);
  return (
    <View style={editorStyles.editor}>
      <ScrollView style={editorStyles.editor} contentContainerStyle={orderViewStyles.content} nestedScrollEnabled>
        <Card style={orderViewStyles.card}>
          <View style={orderViewStyles.heading}>
            <Text numberOfLines={2} style={[styles.cardTitle, orderViewStyles.headingTitle]}>
              {[order.number, order.supplier?.name].filter(Boolean).join(' · ')}
            </Text>
            {order.version > 1 ? <Text style={styles.cellSub}>Version {order.version}</Text> : null}
            <Badge status={s} />
          </View>
          <View style={orderViewStyles.infoRow}>
            <Info label="PO Date" value={order.date} style={orderViewStyles.info} />
            <Info label="Delivery Date" value={order.expectedDate} style={orderViewStyles.info} />
            <Info label="Reference" value={order.referenceNo} style={orderViewStyles.info} />
          </View>
          <PurchaseViewSection title="Order Details" icon="clipboard-text-outline" expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            <View style={orderViewStyles.infoRow}>
              <Info label="GSTIN" value={order.supplier?.gstin} style={orderViewStyles.info} />
              <Info label="Credit Days" value={order.creditDays} style={orderViewStyles.info} />
              <Info label="Type" value={[TYPE_LABEL[order.poType] || order.poType, order.sourceRef].filter(Boolean).join(' · ')} style={orderViewStyles.info} />
              <Info label="Created by" value={order.createdBy} style={orderViewStyles.info} />
              <Info label="Approved by" value={order.approvedBy} style={orderViewStyles.info} />
              {order.statusReason ? <Info label="Status reason" value={order.statusReason} style={orderViewStyles.info} /> : null}
              {order.remarks ? <Info label="Remarks" value={order.remarks} style={orderViewStyles.info} /> : null}
            </View>
            <Totals compact style={orderViewStyles.totalDetails} rows={[['Gross', t.gross], t.discount ? ['Discount', -t.discount] : null, ...taxRows]} />
          </PurchaseViewSection>
        </Card>
        <Card style={orderViewStyles.products}>
          <View style={{ height: tableHeight }}>
            <Table rows={order.lines} numbered scrollRows empty="No products."
              columns={[
                productColumn({ showVariantDetails: true, facts: line => [line.reason] }),
                qtyViewColumn({ title: 'Ordered' }),
                { key: 'received', title: 'Received', width: 76, align: 'right', priority: 1, render: line => qty(line.receivedQty) },
                { key: 'pending', title: 'Pending', width: 70, align: 'right', priority: 2, render: line => <Text style={[styles.cell, open && line.pendingQty > 0 && orderViewStyles.pending]}>{qty(line.pendingQty)}</Text> },
                { key: 'rate', title: 'Basic Cost', width: 84, align: 'right', render: line => money(line.rate) },
                { key: 'cost', title: 'Cost Price', width: 84, align: 'right', render: line => money(costPriceOf(line.rate, line.taxPercent)) },
                discViewColumn(),
                { key: 'gstPercent', title: 'GST %', width: 54, align: 'right', render: line => `${qty(line.taxPercent)}%` },
                { key: 'gstValue', title: 'GST Value', width: 78, align: 'right', render: line => line.tax == null ? '—' : money(line.tax) },
                { key: 'taxable', title: 'Taxable Amount', width: 100, align: 'right', render: line => money(line.taxable) },
                { key: 'total', title: 'Amount', width: 100, align: 'right', keep: true, render: line => <Text style={styles.cellStrong}>{money(line.total)}</Text> },
              ]} />
          </View>
          <Totals compact style={orderViewStyles.totals} rows={[['Taxable Amount', t.taxable], ['GST', round2(taxRows.reduce((sum, [, amount]) => sum + toNumber(amount), 0))], ['Round Off', t.roundOff], ['Net PO Amount', t.net, true]]} />
        </Card>
        {order.grns.length || order.versions.length ? (
          <Card style={orderViewStyles.history}>
            <PurchaseViewSection title="History" icon="history" expanded={historyOpen} onToggle={() => setHistoryOpen(open => !open)}>
              {order.grns.map(grn => <Text key={String(grn.id)} style={styles.cell}>{grn.number} · {grn.date} · {STATUS[grn.status]?.label || grn.status}</Text>)}
              {order.versions.map(version => <Text key={version.version} style={styles.cell}>Version {version.version} · {version.reason}</Text>)}
            </PurchaseViewSection>
          </Card>
        ) : null}
      </ScrollView>
      {hasMoreActions && moreOpen ? (
        <View style={[styles.actions, orderViewStyles.actions]}>
          {isAdmin && open && canReceive ? <Btn label="Amend" kind="secondary" icon="file-edit-outline" onPress={() => onEdit(order)} /> : null}
          {s === 'pending_approval' ? <Btn label="Reject" kind="danger" icon="close" onPress={() => { setMoreOpen(false); setAsking('reject'); }} /> : null}
          <Btn label={s === 'partially_received' ? 'Short close' : 'Cancel PO'} kind="danger" icon="cancel" onPress={() => { setMoreOpen(false); setAsking('cancel'); }} />
        </View>
      ) : null}
      <View style={[styles.actions, orderViewStyles.actions]}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        <Btn label="Print / share" kind="secondary" icon="share-variant-outline" onPress={() => sharePdf(purchaseOrderHtml(order, store), `${order.number}_${order.supplier?.code || ''}`)} />
        {hasMoreActions ? <Btn label={moreOpen ? 'Less' : 'More'} kind="secondary" icon={moreOpen ? 'chevron-down' : 'dots-horizontal'} onPress={() => setMoreOpen(open => !open)} /> : null}
        {draft ? <Btn label="Edit" kind={isAdmin ? 'secondary' : 'primary'} icon="pencil-outline" onPress={() => onEdit(order)} /> : null}
        {isAdmin && draft ? <Btn label="Approve" icon="check-decagram-outline" busy={busy === 'approve'} onPress={() => act('approve')} /> : null}
        {isAdmin && open && !canReceive ? <Btn label="Amend" icon="file-edit-outline" onPress={() => onEdit(order)} /> : null}
        {canReceive ? <Btn label="Receive goods (GRN)" icon="package-down" onPress={() => navigation.navigate('GrnScreen', { open: 'new', poId: String(order.id), at: Date.now() })} /> : null}
      </View>
      <ReasonModal visible={!!asking} title={asking === 'reject' ? 'Reject purchase order' : s === 'partially_received' ? 'Short close purchase order' : 'Cancel purchase order'}
        message={asking === 'reject' ? 'The PO goes back to draft.' : s === 'partially_received' ? 'Goods already received stay; the rest is cancelled.' : 'The PO cannot be used for receiving after this.'}
        confirmLabel={asking === 'reject' ? 'Reject' : 'Confirm'} onClose={() => setAsking(null)} onConfirm={reason => act(asking, reason)} />
    </View>
  );
}

// Auto PO: average-sales, ZenxPOS AI forecast or min/max suggestions -> draft POs per supplier.
function AutoPo({ initialMethod, onCreated, onCancel }) {
  const api = usePurchaseApi();
  const ai = useAiApi();
  const aiEnabled = useAiEnabled();
  const { options: supplierOptions } = useSupplierOptions();
  const [form, setForm] = useState({ method: (initialMethod === 'forecast' && !aiEnabled ? null : initialMethod) || 'avg_sales', supplierId: null, fromDate: daysBefore(30), toDate: todayText(), coverageDays: '15', leadTimeDays: '', includePendingPo: true, includePendingGrn: false });
  const [result, setResult] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const generate = async () => {
    setLoading(true);
    try {
      const body = { ...form, coverageDays: Number(form.coverageDays) || 15, leadTimeDays: form.leadTimeDays === '' ? null : Number(form.leadTimeDays), ...(form.method !== 'avg_sales' ? { fromDate: null, toDate: null } : {}) };
      let data;
      if (form.method === 'forecast') {
        // ZenxPOS AI: takes the AI reorder credits; a repeat with the same settings today is free.
        const response = await ai.run('smartReorder', body);
        data = response?.result?.reorder;
        if (response?.credits) toastOk('ZenxPOS AI', `${response.charged ? `${response.charged} credits used` : 'No credits used'} · ${response.credits.left} of ${response.credits.daily} left today`);
      } else data = (await api.post(PURCHASE.autoPoSuggest, body))?.data;
      setResult(data);
      setRows((data?.rows || []).map(row => ({ ...row, purchaseQty: String(row.purchaseQty), rate: String(row.rate), cost: String(costPriceOf(row.rate, row.taxPercent)) })));
    } catch (error) { toastError('Auto PO', error, 'Could not calculate suggestions.'); }
    finally { setLoading(false); }
  };
  const update = (variantId, key, value) => setRows(current => current.map(row => (String(row.variantId) === String(variantId) ? {
    ...row, [key]: value,
    ...(key === 'purchaseQty' ? { selected: toNumber(value) > 0 && !!row.supplierId } : {}),
    ...(key === 'rate' ? { cost: value === '' ? '' : String(costPriceOf(value, row.taxPercent)) } : key === 'cost' ? { rate: value === '' ? '' : String(basicCostOf(value, row.taxPercent)) } : {}),
  } : row)));
  const selected = rows.filter(row => row.selected && row.supplierId && toNumber(row.purchaseQty) > 0);
  const suppliersCount = new Set(selected.map(row => String(row.supplierId))).size;
  const total = round2(selected.reduce((sum, row) => sum + toNumber(row.purchaseQty) * toNumber(row.rate), 0));
  const create = async () => {
    setCreating(true);
    try {
      const response = await api.post(PURCHASE.autoPoCreate, { method: form.method, rows: selected.map(row => ({ variantId: String(row.variantId), supplierId: String(row.supplierId), qty: toNumber(row.purchaseQty), rate: toNumber(row.rate), purchaseUnit: row.purchaseUnit || null, caseQty: row.unitPackSize > 0 ? row.unitPackSize : 1, suggestedQty: row.suggestedQty, reason: Number(row.suggestedQty) === toNumber(row.purchaseQty) ? row.reason : [row.reason, 'Manual'].filter(Boolean).join(', ') })) });
      const created = response?.data?.created || [];
      toastOk('Auto PO', `Created ${created.map(item => item.number).join(', ')} as draft${created.length === 1 ? '' : 's'}. Review and approve.`);
      onCreated();
    } catch (error) { toastError('Auto PO', error, 'Could not create the POs.'); }
    finally { setCreating(false); }
  };
  const avg = form.method === 'avg_sales', forecast = form.method === 'forecast', bySales = avg || forecast;
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Card title="Auto purchase order">
        <Choice options={[{ value: 'avg_sales', label: 'Average sales based' }, ...(aiEnabled ? [{ value: 'forecast', label: '✦ ZenxPOS AI forecast' }] : []), { value: 'mbq', label: 'Product-wise min / max stock' }]} value={form.method} onChange={value => { set('method', value); setResult(null); setRows([]); }} />
        <Text style={[styles.note, { marginVertical: 10 }]}>
          {forecast ? 'ZenxPOS AI forecasts each product from its last 8 weeks of sales: its weekday pattern and recent trend. Target = forecast per day × (coverage days + lead time) + safety stock. Suggested = target − net stock. Uses 5 ZenxPOS AI credits.'
            : avg ? 'Avg daily sales = net sales ÷ days in the period. Target = avg × (coverage days + lead time) + safety stock. Suggested = target − net stock, where net stock = available + pending PO.'
              : 'When net stock (available + pending PO) is below the minimum, order up to the maximum. Order multiple rounds up; supplier MOQ is the smallest order.'}
        </Text>
        <View style={styles.grid}>
          <Select label="Supplier" value={form.supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={value => set('supplierId', value)} style={styles.col} />
          {avg ? <DateField label="Sales from" required value={form.fromDate} onChange={value => set('fromDate', value)} style={styles.col} /> : null}
          {avg ? <DateField label="Sales to" required value={form.toDate} onChange={value => set('toDate', value)} style={styles.col} /> : null}
          {bySales ? <Field label="Coverage days" value={form.coverageDays} onChangeText={value => set('coverageDays', value)} keyboardType="number-pad" style={styles.col} /> : null}
          {bySales ? <Field label="Lead time days" value={form.leadTimeDays} onChangeText={value => set('leadTimeDays', value)} keyboardType="number-pad" placeholder="From product settings" style={styles.col} /> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Switch value={form.includePendingPo} onValueChange={value => set('includePendingPo', value)} /><Text style={styles.label}>Count pending PO quantity</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Switch value={form.includePendingGrn} onValueChange={value => set('includePendingGrn', value)} /><Text style={styles.label}>Count unposted GRNs (without PO)</Text></View>
          <View style={{ flex: 1 }} />
          <Btn label="Cancel" kind="secondary" onPress={onCancel} />
          <Btn label={result ? 'Recalculate' : 'Generate'} icon="calculator-variant-outline" busy={loading} onPress={generate} />
        </View>
      </Card>
      {result ? (
        <Card title={`Suggestions (${rows.length})`} right={<View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn small kind="secondary" label="Select all" onPress={() => setRows(current => current.map(row => ({ ...row, selected: !!row.supplierId && toNumber(row.purchaseQty) > 0 })))} />
          <Btn small kind="secondary" label="Select none" onPress={() => setRows(current => current.map(row => ({ ...row, selected: false })))} />
        </View>}>
          <Text style={styles.hint}>Stock as on {result.stockAsOn}{avg ? ` · ${result.days} days of sales` : forecast ? ' · forecast from the last 8 weeks of sales' : ''}. Products without a supplier cannot be ordered — set a preferred supplier or pick one above.</Text>
          <View>
            <Table rows={rows} keyOf={row => String(row.variantId)} empty="Nothing to reorder."
              columns={[
                { key: 'sel', title: '', width: 30, keep: true, align: 'center', render: row => <TouchableOpacity disabled={!row.supplierId} onPress={() => update(row.variantId, 'selected', !row.selected)}><Icon name={row.selected ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={row.supplierId ? C.primary : 'var(--muted-color)'} /></TouchableOpacity> },
                {
                  key: 'product', title: 'Product', flex: 3, minWidth: 180, keep: true, render: row => {
                    const reason = Number(row.suggestedQty) !== toNumber(row.purchaseQty) && toNumber(row.purchaseQty) > 0 ? [row.reason, 'Manual'].filter(Boolean).join(', ') : row.reason;
                    return <View><Text style={styles.cellStrong} numberOfLines={2}>{row.productName}</Text><Text style={styles.cellSub} numberOfLines={1}>{row.productCode} · {row.packSize}</Text>
                      {row.supplierName ? <Text style={styles.cellSub} numberOfLines={1}>{row.supplierName}</Text> : <Text style={[styles.cellSub, { color: C.danger }]}>No supplier</Text>}
                      {reason ? <Text style={[styles.cellSub, { fontStyle: 'italic' }]} numberOfLines={2}>{reason}</Text> : null}</View>;
                  }
                },
                { key: 'demand', title: forecast ? 'Forecast / day' : avg ? 'Sales · per day' : 'Min / Max', width: 96, align: 'right', priority: 90, render: row => (forecast ? qty(row.avgDailySales) : avg ? <View style={{ alignItems: 'flex-end' }}><Text style={styles.cell}>{qty(row.salesQty)}</Text><Text style={styles.cellSub}>{qty(row.avgDailySales)} / day</Text></View> : `${qty(row.minStock)} / ${qty(row.maxStock)}`) },
                { key: 'stock', title: 'Stock', width: 96, align: 'right', render: row => <View style={{ alignItems: 'flex-end' }}><Text style={styles.cell}>{qty(row.available)}</Text><Text style={styles.cellSub}>PO {qty(row.pendingPo)} · net {qty(row.netStock)}</Text></View> },
                { key: 'suggested', title: 'Suggested', width: 78, align: 'right', render: row => <Text style={styles.cellStrong}>{qty(row.suggestedQty)}</Text> },
                { key: 'qty', title: 'Order qty', width: 96, align: 'right', keep: true, render: row => <View style={styles.stack}><CellInput value={row.purchaseQty} onChange={value => update(row.variantId, 'purchaseQty', value)} width={80} />{row.purchaseUnit && row.unitPackSize > 0 ? <Text style={styles.cellSub}>{unitsOf(row.purchaseQty, row.unitPackSize)} {row.purchaseUnit}</Text> : null}</View> },
                { key: 'rate', title: 'Rate / with GST', width: 100, align: 'right', keep: true, render: row => <View style={styles.stack}><CellInput value={row.rate} onChange={value => update(row.variantId, 'rate', value)} width={92} /><CellInput small value={row.cost} onChange={value => update(row.variantId, 'cost', value)} width={92} /></View> },
                { key: 'amount', title: 'Before GST', width: 100, align: 'right', keep: true, render: row => <Text style={styles.cellStrong}>{money(toNumber(row.purchaseQty) * toNumber(row.rate))}</Text> },
              ]} />
          </View>
          <View style={[styles.actions, { alignItems: 'center' }]}>
            <Text style={styles.cell}>{selected.length} product{selected.length === 1 ? '' : 's'} · {suppliersCount} supplier{suppliersCount === 1 ? '' : 's'} · {money(total)} before GST</Text>
            <Btn label={`Create ${suppliersCount || ''} draft PO${suppliersCount === 1 ? '' : 's'}`} icon="file-document-multiple-outline" disabled={!selected.length} busy={creating} onPress={create} />
          </View>
        </Card>
      ) : null}
    </ScrollView>
  );
}

export default function PurchaseOrderScreen() {
  const route = useRoute();
  const params = route.params || {};
  const [view, setView] = useState({ mode: 'list' });
  const [listKey, setListKey] = useState(0);
  // Opening from the dashboard or another screen (params carry a fresh `at`).
  useEffect(() => {
    if (params.open === 'new') setView({ mode: 'edit', order: null });
    else if (params.open === 'auto') setView({ mode: 'auto', method: params.method });
    else if (params.openId) setView({ mode: 'view', id: params.openId });
    else setView({ mode: 'list' });
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const toList = useCallback(() => { setView({ mode: 'list' }); setListKey(key => key + 1); }, []);
  usePurchaseBack(useCallback(() => backFromView(view.mode, toList), [view.mode, toList]));
  const title = view.mode === 'edit' && !view.order ? 'New Purchase Order' : ({ list: 'Purchase Orders', edit: 'Purchase Order', view: 'Purchase Order', auto: 'Auto Purchase Order' })[view.mode];
  return (
    <Screen title={title} subtitle={view.mode === 'list' ? 'Order goods from suppliers; approved POs are received on a GRN' : undefined} right={view.mode === 'list' ? <AiButton feature="smartReorder" onRun={() => setView({ mode: 'auto', method: 'forecast' })} /> : undefined}>
      {view.mode === 'list' ? <OrderList key={listKey} initialStatus={params.status} onOpen={id => setView({ mode: 'view', id })} onNew={() => setView({ mode: 'edit', order: null })} onAuto={() => setView({ mode: 'auto' })} /> : null}
      {view.mode === 'edit' ? <OrderEditor key={view.order?.id || 'new'} order={view.order} onCancel={() => (view.order ? setView({ mode: 'view', id: view.order.id }) : toList())} onDone={id => setView({ mode: 'view', id })} /> : null}
      {view.mode === 'view' ? <OrderView key={String(view.id)} id={view.id} onBack={toList} onChanged={() => { }} onEdit={order => setView({ mode: 'edit', order })} /> : null}
      {view.mode === 'auto' ? <AutoPo initialMethod={view.method} onCancel={toList} onCreated={toList} /> : null}
    </Screen>
  );
}
