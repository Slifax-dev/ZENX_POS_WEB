import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from '../../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import { costPriceOf, editLine, lineValue, money, PURCHASE, qty, round2, todayText, toNumber, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { discViewColumn, inputColumn, productColumn, qtyViewColumn, rateColumn } from '../../purchase/lineColumns';
import { purchaseInvoiceHtml, sharePdf } from '../../purchase/documents';
import { backFromView, Badge, Btn, C, Card, Choice, DateField, Detail, Field, Info, ProductSearch, purchaseListStyles as listStyles, PurchaseViewSection, purchaseViewStyles as viewStyles, ReasonModal, Screen, Select, styles, supplierGstinColumn, Table, toastError, toastOk, Toolbar, Totals, useSupplierOptions, usePurchaseBack, useCanOpen, usePurchaseEntryFocus } from '../../purchase/ui';
import { AiButton } from '../../browser'

const STATUSES = [{ value: '', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'unpaid,partially_paid', label: 'Unpaid' }, { value: 'paid', label: 'Paid' }, { value: 'cancelled', label: 'Cancelled' }];
const DISCOUNT_TYPES = [{ value: 'percent', label: '%' }, { value: 'amount', label: '₹' }];

// Same order as the server: line discounts, overall discount, then scheme discount on the rest,
// spread over the lines by taxable value before GST.
function invoiceTotals(lines, overall, scheme) {
  const base = lines.map(line => lineValue(line));
  const afterLines = round2(base.reduce((sum, line) => sum + line.taxable, 0));
  const header = (amountBase, discount) => (discount.type === 'percent' ? round2(amountBase * Math.min(Math.max(toNumber(discount.value), 0), 100) / 100) : round2(Math.min(Math.max(toNumber(discount.value), 0), amountBase)));
  const overallAmount = header(afterLines, overall), schemeAmount = header(round2(afterLines - overallAmount), scheme);
  const headerTotal = round2(overallAmount + schemeAmount);
  let spread = 0;
  const values = base.map((line, index) => {
    const share = index === base.length - 1 ? round2(headerTotal - spread) : afterLines > 0 ? round2(headerTotal * line.taxable / afterLines) : 0;
    spread = round2(spread + share);
    const taxable = round2(Math.max(line.taxable - share, 0)), tax = round2(taxable * toNumber(lines[index].taxPercent) / 100);
    return { ...line, taxable, tax, total: round2(taxable + tax) };
  });
  const taxable = round2(values.reduce((sum, line) => sum + line.taxable, 0)), tax = round2(values.reduce((sum, line) => sum + line.tax, 0)), exact = round2(taxable + tax);
  return { values, lineDiscount: round2(base.reduce((sum, line) => sum + line.discount, 0)), overallAmount, schemeAmount, taxable, tax, roundOff: round2(Math.round(exact) - exact), exact };
}

function InvoiceList({ initialStatus, onOpen, onNew }) {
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
  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.invoices, { page, search: query, status, ...(supplierId ? { supplierId } : {}) });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
    } catch (error) { toastError('Purchase invoices', error, 'Could not load invoices.'); }
    finally { setLoading(false); }
  }, [api, query, status, supplierId]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  return (
    <View style={listStyles.screen}>
      <Toolbar style={listStyles.toolbar} search={search} onSearch={text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); }} placeholder="Invoice or supplier bill no"
        statuses={STATUSES} status={status} onStatus={setStatus}
        extra={<Select value={supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={setSupplierId} style={listStyles.supplierFilter} />}
        onNew={onNew} newLabel="New invoice" />
      <View style={listStyles.table}>
        <Table virtualized numbered="Sl No" rows={rows} loading={loading && !rows.length} onRowPress={row => onOpen(row.id)} empty="No purchase invoices."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'number', title: 'Invoice No', width: 100, keep: true, render: row => <Text numberOfLines={2} style={styles.cellStrong}>{row.number}</Text> },
            { key: 'bill', title: 'Supplier bill', minWidth: 115, priority: 5, render: row => <View><Text style={styles.cell}>{row.supplierInvoiceNo}</Text><Text style={styles.cellSub}>{row.supplierInvoiceDate}</Text></View> },
            { key: 'supplier', title: 'Supplier', minWidth: 110, flex: 2, keep: true, render: row => <Text numberOfLines={2} style={styles.cell}>{row.supplierName || row.supplier?.name || '—'}</Text> },
            supplierGstinColumn(suppliers),
            { key: 'grn', title: 'GRN', minWidth: 90, priority: 8, render: row => row.grnNumber },
            { key: 'due', title: 'Due date', width: 90, priority: 3, render: row => row.dueDate },
            { key: 'taxable', title: 'Taxable Amount', width: 102, align: 'right', priority: 6, render: row => money(row.taxable) },
            { key: 'net', title: 'Net Amount', width: 100, align: 'right', priority: 2, render: row => <Text style={styles.cellStrong}>{money(row.netAmount)}</Text> },
            { key: 'status', title: 'Status', width: 110, align: 'center', priority: 0, render: row => <View><Badge status={row.status} /></View> },
          ]} />
      </View>
    </View>
  );
}

function InvoiceEditor({ invoice, initialGrnId, onDone, onCancel }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { height } = useWindowDimensions();
  const [pending, setPending] = useState([]);
  const [grn, setGrn] = useState(null);
  const [head, setHead] = useState(() => ({
    grnId: invoice ? String(invoice.grnId) : initialGrnId || null, date: invoice?.date || todayText(), supplierInvoiceNo: invoice?.supplierInvoiceNo || '', supplierInvoiceDate: invoice?.supplierInvoiceDate || '',
    creditDays: invoice ? String(invoice.creditDays) : '', overall: invoice?.overall ? { type: invoice.overall.type, value: String(invoice.overall.value) } : { type: 'percent', value: '0' },
    scheme: invoice?.scheme ? { type: invoice.scheme.type, value: String(invoice.scheme.value) } : { type: 'percent', value: '0' }, roundOff: '', varianceReason: invoice?.varianceReason || '', remarks: invoice?.remarks || '',
  }));
  const [lines, setLines] = useState([]);
  const [busy, setBusy] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [editableRowKey, setEditableRowKey] = useState(null);
  const [editingCell, setEditingCell] = useState(false);
  const [editingEntry, setEditingEntry] = usePurchaseEntryFocus();
  const [searchedRowKey, setSearchedRowKey] = useState(null);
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

  useEffect(() => {
    if (invoice) return;
    api.get(PURCHASE.grns, { pendingInvoice: 1, page: 1 })
      .then(data => setPending((data?.rows || []).map(row => ({ value: String(row.id), label: `${row.number} · ${row.supplierName}`, sub: `${row.date}${row.supplierInvoiceNo ? ` · bill ${row.supplierInvoiceNo}` : ''} · ${money(row.totalAmount)}` }))))
      .catch(error => toastError('Purchase invoice', error, 'Could not load GRNs.'));
  }, [api, invoice]);
  const loadGrn = useCallback(async grnId => {
    try {
      const detail = await api.get(PURCHASE.grn(grnId));
      setGrn(detail);
      setEditableRowKey(null);
      setSearchedRowKey(null);
      setHead(current => ({
        ...current, grnId: String(grnId), supplierInvoiceNo: current.supplierInvoiceNo || detail.supplierInvoiceNo || '', supplierInvoiceDate: current.supplierInvoiceDate || detail.supplierInvoiceDate || '',
        creditDays: current.creditDays || String(detail.supplier?.creditDays ?? 0),
      }));
      const saved = new Map((invoice?.lines || []).map(line => [String(line.grnLineId), line]));
      setLines(detail.lines.filter(line => line.invoiceableQty > 0 || saved.has(String(line.id))).map(line => {
        const mine = saved.get(String(line.id));
        return {
          key: String(line.id), grnLineId: String(line.id), productName: line.productName, productCode: line.productCode, accepted: line.acceptedQty, invoiced: line.invoicedQty, open: line.invoiceableQty,
          grnRate: line.rate, taxPercent: line.taxPercent, qty: String(mine ? mine.qty : line.invoiceableQty), rate: String(mine ? mine.rate : line.rate), discountPercent: String(mine ? mine.discountPercent : line.discountPercent),
          cost: String(costPriceOf(mine ? mine.rate : line.rate, line.taxPercent)), hsn: line.hsn, eanCode: line.eanCode, packSize: line.packSize,
          productId: line.productId, variantId: line.variantId, variantCode: line.variantCode,
        };
      }));
    } catch (error) { toastError('Purchase invoice', error, 'Could not load the GRN.'); }
  }, [api, invoice]);
  useEffect(() => { if (head.grnId) loadGrn(head.grnId); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const searchedLine = lines.find(line => line.key === searchedRowKey) || null;
  // The product search looks only at the lines of the selected GRN.
  const searchInvoiceLines = useCallback(async value => {
    const term = value.trim().toLowerCase();
    return lines
      .filter(line => [line.productName, line.productCode, line.variantCode, line.eanCode].some(text => text && String(text).toLowerCase().includes(term)))
      .map(line => ({ ...line, rate: toNumber(line.rate), stock: line.open }));
  }, [lines]);
  const included = lines.filter(line => toNumber(line.qty) > 0);
  const totals = invoiceTotals(included, head.overall, head.scheme);
  const valuesByLine = new Map(included.map((line, index) => [line.key, totals.values[index]]));
  const roundOff = head.roundOff !== '' && isAdmin ? toNumber(head.roundOff) : totals.roundOff;
  const overallPercent = toNumber(head.overall.value);
  const overallError = head.overall.type === 'percent' && overallPercent !== 0 && (overallPercent < 1 || overallPercent > 99) ? 'Enter 1 to 99%' : null;
  const variance = included.some(line => Math.abs(toNumber(line.rate) - line.grnRate) > 0.0005);
  const save = async post => {
    if (!head.grnId) { toastError('Purchase invoice', null, 'Select the GRN.'); return; }
    if (!head.supplierInvoiceNo.trim() || !head.supplierInvoiceDate) { toastError('Purchase invoice', null, 'Enter the supplier invoice number and date.'); return; }
    if (!included.length) { toastError('Purchase invoice', null, 'Enter an invoice quantity for at least one product.'); return; }
    const over = included.find(line => toNumber(line.qty) > line.open + 1e-9 && !invoice);
    if (over) { toastError('Purchase invoice', null, `${over.productName}: only ${qty(over.open)} is left to invoice.`); return; }
    if (variance && !isAdmin) { toastError('Purchase invoice', null, 'The rate differs from the GRN. Only an admin can accept a rate difference.'); return; }
    if (variance && !head.varianceReason.trim()) { toastError('Purchase invoice', null, 'Give a reason for the rate difference.'); return; }
    if (overallError) { toastError('Purchase invoice', null, 'Overall invoice discount must be between 1% and 99%.'); return; }
    const run = async () => {
      setBusy(post ? 'post' : 'save');
      try {
        const body = {
          grnId: head.grnId, date: head.date, supplierInvoiceNo: head.supplierInvoiceNo.trim(), supplierInvoiceDate: head.supplierInvoiceDate, creditDays: head.creditDays === '' ? null : Math.round(toNumber(head.creditDays)),
          overall: { type: head.overall.type, value: toNumber(head.overall.value) }, scheme: { type: head.scheme.type, value: toNumber(head.scheme.value) },
          roundOff: head.roundOff !== '' && isAdmin ? toNumber(head.roundOff) : null, varianceReason: variance ? head.varianceReason : null, remarks: head.remarks, post,
          lines: included.map(line => ({ grnLineId: line.grnLineId, qty: toNumber(line.qty), rate: toNumber(line.rate), discountPercent: toNumber(line.discountPercent) })),
        };
        const response = await api.post(invoice ? PURCHASE.invoice(invoice.id) : PURCHASE.invoices, body);
        toastOk('Purchase invoice', `${response.data.number} ${post ? 'posted — added to the supplier payable' : 'saved as draft'}.`);
        onDone(response.data.id);
      } catch (error) { toastError('Purchase invoice', error, 'Could not save the invoice.'); }
      finally { setBusy(''); }
    };
    if (!post) { run(); return; }
    Alert.alert('Post invoice', `Add ${money(round2(totals.exact + roundOff))} to what you owe ${grn?.supplier?.name || 'the supplier'}?`, [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: run }]);
  };
  const discountRow = (key, label, error) => (
    <View style={invoiceEditorStyles.discount}>
      <Field label={label} value={head[key].value} onChangeText={value => set(key, { ...head[key], value })} keyboardType="decimal-pad"
        inputStyle={error ? { borderColor: 'var(--red)' } : null} style={invoiceEditorStyles.discountValue} />
      <Choice options={DISCOUNT_TYPES} value={head[key].type} onChange={type => set(key, { ...head[key], type })} />
      {error ? <Text style={[styles.error, invoiceEditorStyles.discountError]}>{error}</Text> : null}
    </View>
  );
  return (
    <KeyboardAvoidingView style={invoiceEditorStyles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onTouchEnd={() => changeEditableRow(null)}>
      <View style={invoiceEditorStyles.content}>
        <Card style={[viewStyles.card, (editingCell || editingEntry) && invoiceEditorStyles.hidden]}>
          <PurchaseViewSection title={!detailsOpen && grn?.supplier?.name ? grn.supplier.name : invoice ? `Edit ${invoice.number}` : 'Invoice Details'}
            icon="clipboard-text-outline" expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            <ScrollView style={{ maxHeight: Math.max(90, height * 0.36) }} contentContainerStyle={invoiceEditorStyles.details}
              nestedScrollEnabled keyboardShouldPersistTaps="handled">
              <View style={invoiceEditorStyles.fields}>
                {invoice ? <Info label="GRN" value={invoice.grnNumber} style={invoiceEditorStyles.source} /> :
                  <Select label="GRN (Goods Received)" required value={head.grnId} options={pending} onChange={loadGrn} placeholder="Select a posted GRN" style={invoiceEditorStyles.source} />}
                <Field label="Supplier" value={grn?.supplier?.name || invoice?.supplier?.name || ''} placeholder="Select a GRN first" editable={false} style={invoiceEditorStyles.source} />
                <Field label="GSTIN" value={grn?.supplier?.gstin || invoice?.supplier?.gstin || (grn || invoice ? 'Unregistered' : '')}
                  placeholder="Select a GRN first" editable={false} accessibilityState={{ disabled: true }} style={invoiceEditorStyles.field} />
              </View>
              <View style={invoiceEditorStyles.fields}>
                <Field label="Supplier Invoice No" required value={head.supplierInvoiceNo} onChangeText={value => set('supplierInvoiceNo', value)} maxLength={50} style={invoiceEditorStyles.field} />
                <DateField label="Supplier Invoice Date" required value={head.supplierInvoiceDate} onChange={value => set('supplierInvoiceDate', value)} style={invoiceEditorStyles.field} />
                <Field label="Credit Days" value={head.creditDays} onChangeText={value => set('creditDays', value)} keyboardType="number-pad" hint="Added to the supplier invoice date to calculate the due date." style={invoiceEditorStyles.field} />
                <DateField label="Entry Date" required value={head.date} onChange={value => set('date', value)} style={invoiceEditorStyles.field} />
                <Field label="Remarks" value={head.remarks} onChangeText={value => set('remarks', value)} multiline maxLength={2000} style={invoiceEditorStyles.source} inputStyle={invoiceEditorStyles.remarks} />
              </View>
              <View style={invoiceEditorStyles.fields}>
                {discountRow('overall', head.overall.type === 'percent' ? 'Overall invoice discount (1–99%)' : 'Overall invoice discount', overallError)}
                {discountRow('scheme', 'Supplier scheme discount')}
                {isAdmin ? <Field label="Rounding (admin)" value={head.roundOff} onChangeText={value => set('roundOff', value)} keyboardType="numbers-and-punctuation" placeholder={`Auto ${totals.roundOff}`} style={invoiceEditorStyles.field} /> : null}
              </View>
              <Text style={styles.hint}>Any quantity left unbilled stays pending. Rate differences require admin approval and a reason.</Text>
            </ScrollView>
          </PurchaseViewSection>
        </Card>
        {!editingCell ? (
          <View style={invoiceEditorStyles.productSearch} onTouchEnd={event => event.stopPropagation()}>
            <ProductSearch key={head.grnId} modalSearch scanBarcode searchItems={searchInvoiceLines} onInputFocusChange={setEditingEntry}
              disabled={!lines.length} disabledHint={head.grnId ? 'No invoice products' : 'Select a GRN first'}
              stagedProduct={searchedLine} onClearStagedProduct={() => setSearchedRowKey(null)}
              onPick={line => { setSearchedRowKey(line.key); changeEditableRow(line.key); }} />
          </View>
        ) : null}
        <Card style={invoiceEditorStyles.products}>
          <Table rows={lines} keyOf={line => line.key} numbered scrollRows
            editableRowKey={editableRowKey} onRowPress={line => changeEditableRow(line.key === editableRowKey ? null : line.key)}
            onCellEditingChange={setEditingCell} onTouchEnd={event => event.stopPropagation()}
            empty={head.grnId ? 'Nothing left to invoice on this GRN.' : 'Select a GRN.'}
            columns={[
              { ...productColumn({ facts: line => [`GRN ${qty(line.accepted)} · invoiced ${qty(line.invoiced)}`] }), minWidth: 150 },
              { ...inputColumn({ key: 'qty', title: 'Invoice Qty', value: line => line.qty, onChange: (line, value) => edit(line, 'qty', value), width: 76, keep: true }), startRightGroup: true },
              rateColumn({ edit, inline: true, note: line => (Math.abs(toNumber(line.rate) - toNumber(line.grnRate)) > 0.0005 ? <Text style={[styles.cellSub, viewStyles.pending]}>GRN {money(line.grnRate)}</Text> : null) }),
              inputColumn({ key: 'disc', title: 'Disc %', value: line => line.discountPercent, onChange: (line, value) => edit(line, 'discountPercent', value), width: 56 }),
              { key: 'gstPercent', title: 'GST %', width: 54, align: 'right', render: line => `${qty(line.taxPercent)}%` },
              { key: 'gstValue', title: 'GST Value', width: 84, align: 'right', render: line => valuesByLine.has(line.key) ? money(valuesByLine.get(line.key).tax) : '—' },
              { key: 'taxable', title: 'Taxable Amount', width: 102, align: 'right', render: line => valuesByLine.has(line.key) ? money(valuesByLine.get(line.key).taxable) : '—' },
              { key: 'amount', title: 'Amount', width: 108, align: 'right', keep: true, render: line => <Text style={styles.cellStrong}>{valuesByLine.has(line.key) ? money(valuesByLine.get(line.key).total) : '—'}</Text> },
            ]} />
        </Card>
        {variance && !editingCell ? <Field label="Reason for rate difference" required value={head.varianceReason} onChangeText={value => set('varianceReason', value)}
          maxLength={255} style={invoiceEditorStyles.reason} /> : null}
      </View>
      {!editingCell ? <Totals compact style={viewStyles.totals} rows={[['Line Discounts', totals.lineDiscount], totals.overallAmount ? ['Overall Discount', -totals.overallAmount] : null, totals.schemeAmount ? ['Scheme Discount', -totals.schemeAmount] : null, ['Taxable Amount', totals.taxable], ['GST', totals.tax], ['Round Off', roundOff], ['Net Payable', round2(totals.exact + roundOff), true]]} /> : null}
      <View style={[styles.actions, viewStyles.actions, (editingCell || editingEntry) && invoiceEditorStyles.hidden]}>
        <Btn label="Cancel" kind="secondary" onPress={onCancel} />
        <Btn label="Save draft" kind="secondary" icon="content-save-outline" busy={busy === 'save'} disabled={!!busy} onPress={() => save(false)} />
        <Btn label="Save & post" icon="check-decagram-outline" busy={busy === 'post'} disabled={!!busy} onPress={() => save(true)} />
      </View>
    </KeyboardAvoidingView>
  );
}

const invoiceEditorStyles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  content: { flex: 1, minHeight: 0, paddingHorizontal: 14, paddingBottom: 4, gap: 8 },
  details: { paddingTop: 8, paddingBottom: 4, gap: 8 },
  fields: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 },
  field: { flexBasis: 140, flexGrow: 1, maxWidth: '100%', marginBottom: 0 },
  source: { flexBasis: 200, flexGrow: 2, maxWidth: '100%', marginBottom: 0 },
  remarks: { minHeight: 42 },
  discount: { flexBasis: 230, flexGrow: 1, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 6 },
  discountValue: { flex: 1, minWidth: 100, marginBottom: 0 },
  discountError: { width: '100%', marginTop: 0 },
  products: { flex: 1, minHeight: 0, paddingTop: 0, paddingHorizontal: 0, paddingBottom: 6, borderColor: 'var(--border-color)', overflow: 'hidden' },
  reason: { marginBottom: 0 },
});

function InvoiceView({ id, onEdit, onBack }) {
  const api = usePurchaseApi();
  const navigation = useNavigation();
  const canOpen = useCanOpen();
  const store = useStore();
  const isAdmin = useIsAdmin();
  const { height } = useWindowDimensions();
  const [invoice, setInvoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const load = useCallback(async () => {
    try { setInvoice(await api.get(PURCHASE.invoice(id))); }
    catch (error) { toastError('Purchase invoice', error, 'Could not load the invoice.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  if (!invoice) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const t = invoice.totals;
  const post = () => Alert.alert('Post invoice', `Add ${money(t.net)} to what you owe ${invoice.supplier?.name}?`, [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: async () => {
    setBusy(true);
    try { await api.post(PURCHASE.invoiceAction(id, 'post')); toastOk('Purchase invoice', `${invoice.number} posted.`); await load(); }
    catch (error) { toastError('Purchase invoice', error, 'Could not post.'); }
    finally { setBusy(false); }
  } }]);
  const cancel = async reason => {
    try { await api.post(PURCHASE.invoiceAction(id, 'cancel'), { reason }); toastOk('Purchase invoice', `${invoice.number} cancelled.`); setCancelling(false); await load(); }
    catch (error) { toastError('Purchase invoice', error, 'Could not cancel.'); }
  };
  const draft = invoice.status === 'draft';
  const canCancel = draft || (invoice.status === 'unpaid' && isAdmin);
  const canPay = ['unpaid', 'partially_paid'].includes(invoice.status) && invoice.supplier?.id && canOpen('SupplierPaymentScreen', 'add');
  const taxRows = invoice.taxType === 'inter' ? [['IGST', t.igst]] : [['CGST', t.cgst], ['SGST', t.sgst]];
  const tax = round2(taxRows.reduce((sum, [, amount]) => sum + toNumber(amount), 0));
  const tableHeight = Math.min(380, Math.max(150, height * 0.45), 52 + Math.max(1, invoice.lines.length) * 65);
  return (
    <View style={invoiceEditorStyles.fill}>
      <ScrollView style={invoiceEditorStyles.fill} contentContainerStyle={viewStyles.content} nestedScrollEnabled>
        <Card style={viewStyles.card}>
          <View style={viewStyles.heading}>
            <Text numberOfLines={2} style={[styles.cardTitle, viewStyles.headingTitle]}>{[invoice.number, invoice.supplier?.name].filter(Boolean).join(' · ')}</Text>
            <Badge status={invoice.status} />
          </View>
          <View style={viewStyles.infoRow}>
            <Info inline label="Supplier Invoice" value={[invoice.supplierInvoiceNo, invoice.supplierInvoiceDate].filter(Boolean).join(' · ')} style={viewStyles.info} />
            <Info inline label="GRN" value={invoice.grnNumber} style={viewStyles.info} />
            <Info inline label="Due Date" value={invoice.dueDate ? `${invoice.dueDate} (${invoice.creditDays} days)` : ''} style={viewStyles.info} />
          </View>
          {invoice.varianceReason ? <Text style={styles.warn}>Rate differs from the GRN: {invoice.varianceReason}</Text> : null}
          <PurchaseViewSection title="Invoice Details" icon="file-document-outline" expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            <View style={viewStyles.infoRow}>
              <Info inline label="GSTIN" value={invoice.supplier?.gstin} style={viewStyles.info} />
              <Info inline label="Entered by" value={invoice.createdBy} style={viewStyles.info} />
              <Info inline label="Posted by" value={invoice.postedBy} style={viewStyles.info} />
              {invoice.statusReason ? <Info inline label="Cancel reason" value={invoice.statusReason} style={viewStyles.info} /> : null}
              {invoice.remarks ? <Info inline label="Remarks" value={invoice.remarks} style={viewStyles.info} /> : null}
            </View>
            <Totals compact style={viewStyles.totalDetails} rows={[['Gross', t.gross], t.lineDiscount ? ['Line Discounts', -t.lineDiscount] : null, t.overallDiscount ? ['Overall Discount', -t.overallDiscount] : null, t.schemeDiscount ? ['Scheme Discount', -t.schemeDiscount] : null, ...taxRows]} />
          </PurchaseViewSection>
        </Card>
        <Card style={viewStyles.products}>
          <View style={{ height: tableHeight }}>
            <Table rows={invoice.lines} numbered scrollRows empty="No products."
              columns={[
                productColumn(),
                qtyViewColumn({ title: 'Invoice Qty', sub: () => null }),
                { key: 'rate', title: 'Basic Cost', width: 84, align: 'right', render: line => money(line.rate) },
                { key: 'cost', title: 'Cost Price', width: 84, align: 'right', render: line => money(costPriceOf(line.rate, line.taxPercent)) },
                discViewColumn(line => (line.discountAmount + line.headerDiscount ? money(line.discountAmount + line.headerDiscount) : null)),
                { key: 'gstPercent', title: 'GST %', width: 54, align: 'right', render: line => `${qty(line.taxPercent)}%` },
                { key: 'gstValue', title: 'GST Value', width: 84, align: 'right', render: line => money(toNumber(line.cgst) + toNumber(line.sgst) + toNumber(line.igst)) },
                { key: 'taxable', title: 'Taxable Amount', width: 102, align: 'right', render: line => money(line.taxable) },
                { key: 'amount', title: 'Amount', width: 108, align: 'right', keep: true, render: line => <Text style={styles.cellStrong}>{money(line.total)}</Text> },
              ]}
              detail={line => Math.abs(line.rate - line.grnRate) > 0.0005 ? <Detail label="GRN Rate">{money(line.grnRate)}</Detail> : null} />
          </View>
          <Totals compact style={viewStyles.totals} rows={[['Taxable Amount', t.taxable], ['GST', tax], ['Round Off', t.roundOff], ['Net Payable', t.net, true]]} />
        </Card>
      </ScrollView>
      {canCancel && moreOpen ? (
        <View style={[styles.actions, viewStyles.actions]}>
          <Btn label="Cancel invoice" kind="danger" icon="cancel" onPress={() => { setMoreOpen(false); setCancelling(true); }} />
        </View>
      ) : null}
      <View style={[styles.actions, viewStyles.actions]}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        <Btn label="Print / share" kind="secondary" icon="share-variant-outline" onPress={() => sharePdf(purchaseInvoiceHtml(invoice, store), invoice.number)} />
        {canCancel ? <Btn label={moreOpen ? 'Less' : 'More'} kind="secondary" icon={moreOpen ? 'chevron-down' : 'dots-horizontal'} onPress={() => setMoreOpen(open => !open)} /> : null}
        {draft ? <Btn label="Edit" kind="secondary" icon="pencil-outline" onPress={() => onEdit(invoice)} /> : null}
        {draft ? <Btn label="Post" icon="check-decagram-outline" busy={busy} onPress={post} /> : null}
        {canPay ? <Btn label="Pay supplier" icon="cash-multiple" onPress={() => navigation.navigate('SupplierPaymentScreen', { open: 'new', supplierId: String(invoice.supplier.id), at: Date.now() })} /> : null}
      </View>
      <ReasonModal visible={cancelling} title={`Cancel ${invoice.number}`} message={invoice.status === 'unpaid' ? 'The amount is taken off the supplier payable and the GRN goes back to pending invoice.' : undefined} onClose={() => setCancelling(false)} onConfirm={cancel} />
    </View>
  );
}

export default function PurchaseInvoiceScreen() {
  const route = useRoute();
  const params = route.params || {};
  const [view, setView] = useState({ mode: 'list' });
  const [listKey, setListKey] = useState(0);
  useEffect(() => {
    if (params.open === 'new') setView({ mode: 'edit', invoice: null, grnId: params.grnId || null });
    else if (params.openId) setView({ mode: 'view', id: params.openId });
    else { setView({ mode: 'list' }); setListKey(key => key + 1); }
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const toList = useCallback(() => { setView({ mode: 'list' }); setListKey(key => key + 1); }, []);
  usePurchaseBack(useCallback(() => backFromView(view.mode, toList), [view.mode, toList]));
  return (
    <Screen title={view.mode === 'list' ? 'Purchase Invoices' : view.mode === 'edit' && !view.invoice ? 'New Purchase Invoice' : 'Purchase Invoice'}
      subtitle={view.mode === 'list' ? 'Supplier bills matched to goods received; posting adds to the supplier payable' : undefined} right={view.mode === 'list' ? <AiButton feature="billScan" /> : undefined}>
      {view.mode === 'list' ? <InvoiceList key={listKey} initialStatus={params.status} onOpen={id => setView({ mode: 'view', id })} onNew={() => setView({ mode: 'edit', invoice: null })} /> : null}
      {view.mode === 'edit' ? <InvoiceEditor key={view.invoice?.id || `new-${view.grnId || ''}`} invoice={view.invoice} initialGrnId={view.grnId} onCancel={() => (view.invoice ? setView({ mode: 'view', id: view.invoice.id }) : toList())} onDone={id => setView({ mode: 'view', id })} /> : null}
      {view.mode === 'view' ? <InvoiceView key={String(view.id)} id={view.id} onBack={toList} onEdit={invoice => setView({ mode: 'edit', invoice })} /> : null}
    </Screen>
  );
}
