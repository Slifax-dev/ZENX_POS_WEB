import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from '../../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import {  useSafeAreaInsets  } from '../../browser'
import ApiServices from '../../../api/apiServices'
import { costPriceOf, editLine, lineExtras, lineValue, money, PURCHASE, qty, STATUS, sumValues, todayText, toNumber, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { discViewColumn, inputColumn, productColumn, qtyViewColumn, rateColumn, removeColumn } from '../../purchase/lineColumns';
import { grnHtml, sharePdf } from '../../purchase/documents';
import { backFromView, Badge, Btn, C, Card, CellInput, Choice, DateField, Detail, Field, Info, purchaseListStyles as listStyles, PurchaseProductEntry, PurchaseViewSection, purchaseViewStyles as viewStyles, ReasonModal, Screen, Select, styles, supplierGstinColumn, Table, toastError, toastOk, Toolbar, Totals, useSupplierOptions, usePurchaseBack, useCanOpen, usePurchaseEntryFocus } from '../../purchase/ui';

const STATUSES = [{ value: '', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'pending', label: 'Pending invoice' }, { value: 'posted', label: 'Posted' }, { value: 'cancelled', label: 'Cancelled' }];
const listStatus = value => value ? <View><Badge status={value} label={STATUS[value]?.label || String(value).replace(/_/g, ' ')} /></View> : '—';

function GrnList({ initial, onOpen, onNew }) {
  const api = usePurchaseApi();
  const { suppliers, options: supplierOptions } = useSupplierOptions();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(initial.pendingInvoice ? 'pending' : initial.status || '');
  const [supplierId, setSupplierId] = useState(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  const request = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const load = useCallback(async (page = 1) => {
    const current = ++request.current;
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.grns, { page, search: query, ...(status === 'pending' ? { pendingInvoice: 1 } : { status }), ...(supplierId ? { supplierId } : {}) });
      if (current !== request.current) return;
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
    } catch (error) { if (current === request.current) toastError('GRN', error, 'Could not load GRNs.'); }
    finally { if (current === request.current) setLoading(false); }
  }, [api, query, status, supplierId]);
  useFocusEffect(useCallback(() => {
    load(1);
    return () => { request.current++; };
  }, [load]));
  return (
    <View style={listStyles.screen}>
      <Toolbar style={listStyles.toolbar} search={search} onSearch={text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); }} placeholder="GRN or supplier invoice no"
        statuses={STATUSES} status={status} onStatus={setStatus}
        extra={<Select value={supplierId} options={supplierOptions} placeholder="All suppliers" allowClear onChange={setSupplierId} style={listStyles.supplierFilter} />}
        onNew={onNew} newLabel="New GRN" />
      <View style={listStyles.table}>
        <Table virtualized numbered="Sl No" rows={rows} loading={loading && !rows.length} onRowPress={row => onOpen(row.id)} empty="No goods receipts."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'number', title: 'GRN No', width: 100, keep: true, render: row => <Text numberOfLines={2} style={styles.cellStrong}>{row.number}</Text> },
            { key: 'date', title: 'GRN date', width: 90, priority: 3 },
            { key: 'supplier', title: 'Supplier', minWidth: 110, flex: 2, keep: true, render: row => <Text numberOfLines={2} style={styles.cell}>{row.supplierName || row.supplier?.name || '—'}</Text> },
            { ...supplierGstinColumn(suppliers), priority: 5 },
            { key: 'po', title: 'PO', minWidth: 90, priority: 8, render: row => row.poNumber || 'Without PO' },
            { key: 'bill', title: 'Supplier invoice', minWidth: 100, priority: 7, render: row => row.supplierInvoiceNo },
            { key: 'qty', title: 'Qty', width: 52, align: 'right', priority: 6, render: row => qty(row.totalQty) },
            { key: 'amount', title: 'Amount', width: 100, align: 'right', priority: 2, render: row => <Text style={styles.cellStrong}>{money(row.totalAmount)}</Text> },
            { key: 'status', title: 'Receipt status', width: 96, align: 'center', priority: 0, render: row => listStatus(row.status) },
            { key: 'invoiceStatus', title: 'Invoice status', width: 116, align: 'center', priority: 1, render: row => listStatus(row.invoiceStatus) },
          ]} />
      </View>
    </View>
  );
}

const codes = line => ({ hsn: line.hsn, eanCode: line.eanCode, variantCode: line.variantCode, baseUnit: line.baseUnit });
const withExtras = line => ({ ...line, ...lineExtras(line, line.receivedQty) });
const hasPendingQty = line => toNumber(line.pendingQty) > 0 || toNumber(line.pendingFreeQty) > 0;
const fromPoLine = line => withExtras({
  key: String(line.id), poLineId: String(line.id), variantId: line.variantId, productName: line.productName, productCode: line.productCode, packSize: line.packSize, ...codes(line),
  poQty: line.qty, previouslyReceived: line.receivedQty, pending: toNumber(line.pendingQty), poRate: line.rate, taxPercent: line.taxPercent,
  receivedQty: String(toNumber(line.pendingQty)), rejectedQty: '0', rejectionReason: '', freeQty: String(line.pendingFreeQty || 0), rate: String(line.rate), mrp: String(line.mrp || 0),
  salePrice: String(line.salePrice ?? ''),
  discountPercent: String(line.discountPercent || 0), batchNo: '', expiryDate: '', purchaseUnit: line.purchaseUnit, caseQty: line.caseQty,
});
const fromProduct = product => withExtras({
  key: `${product.variantId}-${Date.now()}`, poLineId: null, variantId: product.variantId, productName: product.productName, productCode: product.productCode, packSize: product.packSize, ...codes(product),
  poQty: null, previouslyReceived: null, pending: null, poRate: null, taxPercent: product.taxPercent, receivedQty: String(product.caseQty > 1 ? product.caseQty : 1), rejectedQty: '0', rejectionReason: '', freeQty: '0',
  rate: String(product.rate ?? 0), mrp: String(product.mrp ?? 0), discountPercent: '0', batchNo: '', expiryDate: '', purchaseUnit: product.purchaseUnit, caseQty: product.caseQty,
  salePrice: product.salePrice ?? product.sale_price ?? null,
});

function linePriceError(line) {
  const prices = [
    ['Basic Cost', line.rate],
    ['Cost Price', line.cost],
    ['MRP', line.mrp],
    ['Sale Price', line.salePrice],
  ];
  for (const [label, value] of prices) {
    const text = String(value ?? '').trim();
    if (!text) return `${label} is required.`;
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) || !Number.isFinite(Number(text))) {
      return `Enter a valid non-negative ${label}.`;
    }
  }
  const cost = toNumber(line.cost);
  const mrp = toNumber(line.mrp);
  const salePrice = toNumber(line.salePrice);
  if (mrp < cost) return 'MRP must be at least Cost Price.';
  if (salePrice < cost) return 'Sale Price must be at least Cost Price.';
  if (salePrice > mrp) return 'Sale Price must be at most MRP.';
  return null;
}

function GrnEditor({ grn, initialPoId, onDone, onCancel }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { suppliers, options: supplierOptions } = useSupplierOptions();
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [source, setSource] = useState(grn ? (grn.poId ? 'po' : 'direct') : 'po');
  const [openPos, setOpenPos] = useState([]);
  const [head, setHead] = useState(() => ({
    poId: grn?.poId ? String(grn.poId) : initialPoId || null, supplierId: grn?.supplier ? String(grn.supplier.id) : null, date: grn?.date || todayText(),
    updateProductMasterPrices: grn?.updateProductMasterPrices ?? (grn == null),
    invoiceAvailable: grn?.invoiceAvailable ?? false, supplierInvoiceNo: grn?.supplierInvoiceNo || '', supplierInvoiceDate: grn?.supplierInvoiceDate || '',
    vehicleNo: grn?.vehicleNo || '', remarks: grn?.remarks || '', creditNoteExpected: grn?.creditNoteExpected ?? false, excessReason: grn?.excessReason || '',
  }));
  const [lines, setLines] = useState(() => (grn?.lines || []).map(line => withExtras({
    key: String(line.id), poLineId: line.poLineId ? String(line.poLineId) : null, variantId: line.variantId, productName: line.productName, productCode: line.productCode, packSize: line.packSize, ...codes(line), purchaseUnit: line.purchaseUnit, caseQty: line.caseQty,
    poQty: line.poQty, previouslyReceived: null, pending: null, poRate: line.poRate, taxPercent: line.taxPercent, receivedQty: String(line.receivedQty), rejectedQty: String(line.rejectedQty),
    rejectionReason: line.rejectionReason || '', freeQty: String(line.freeQty), rate: String(line.rate), mrp: String(line.mrp), discountPercent: String(line.discountPercent), batchNo: line.batchNo || '', expiryDate: line.expiryDate || '',
    salePrice: String(line.salePrice ?? ''),
  })));
  const [poInfo, setPoInfo] = useState(null);
  const [busy, setBusy] = useState('');
  const [loadingPo, setLoadingPo] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [stagedLine, setStagedLine] = useState(null);
  const [editableRowKey, setEditableRowKey] = useState(null);
  const [editingCell, setEditingCell] = useState(false);
  const [editingEntry, setEditingEntry] = usePurchaseEntryFocus();
  const poRequest = useRef(0);
  const invalidatePo = useCallback(() => { poRequest.current++; }, []);
  const set = (key, value) => setHead(current => ({ ...current, [key]: value }));
  const setLine = (key, field, value) => setLines(current => current.map(line => (line.key === key ? editLine(line, field, value, 'receivedQty') : line)));
  const edit = (line, field, value) => setLine(line.key, field, value);
  const changeEditableRow = key => {
    if (key === editableRowKey) return;
    if (editingCell) {
      Keyboard.dismiss();
      setEditingCell(false);
    }
    setEditableRowKey(key);
  };
  const changeSource = value => {
    if (value === source) return;
    invalidatePo();
    setLoadingPo(false);
    setSource(value);
    setLines([]);
    setPoInfo(null);
    setStagedLine(null);
    changeEditableRow(null);
    setHead(current => ({ ...current, poId: null, supplierId: null }));
  };
  const pickProduct = async product => {
    const line = fromProduct(product);
    setStagedLine(line);
    if (String(line.salePrice ?? '').trim() !== '' || product.productId == null) return;
    try {
      const response = await api.post(ApiServices.zenxposGetProductDetails, {
        productId: product.productId,
        variantId: product.variantId,
      });
      const variant = response?.data?.variant ?? response?.data?.variantDetails;
      const salePrice = variant?.salePrice ?? variant?.sale_price;
      if (salePrice == null || String(salePrice).trim() === '') return;
      const fillPrice = current => current?.key === line.key && current.salePrice === line.salePrice
        ? { ...current, salePrice: String(salePrice) }
        : current;
      setStagedLine(fillPrice);
      setLines(current => current.map(fillPrice));
    } catch (error) {
      toastError('GRN', error, 'Could not load the product sale price.');
    }
  };
  const addStagedLine = () => {
    if (!stagedLine) return;
    if (toNumber(stagedLine.receivedQty) <= 0 && toNumber(stagedLine.freeQty) <= 0) {
      toastError('GRN', null, 'Enter a received or free quantity greater than 0.');
      return;
    }
    const priceError = linePriceError(stagedLine);
    if (priceError) { toastError('GRN', null, `${stagedLine.productName}: ${priceError}`); return; }
    setLines(current => current.some(line => String(line.variantId) === String(stagedLine.variantId)) ? current : [...current, stagedLine]);
    setStagedLine(null);
  }

  useEffect(() => {
    api.get(PURCHASE.orders, { status: 'approved,partially_received', page: 1 })
      .then(data => setOpenPos((data?.rows || []).map(row => ({ value: String(row.id), label: `${row.number} · ${row.supplierName}`, sub: `${row.date} · ${money(row.netAmount)}${row.status === 'partially_received' ? ' · part received' : ''}` }))))
      .catch(error => toastError('GRN', error, 'Could not load open POs.'));
  }, [api])
  // Loading a PO fills the lines with what is still pending.
  const loadPo = useCallback(async (poId, replaceLines) => {
    const request = ++poRequest.current;
    setLoadingPo(true);
    try {
      const order = await api.get(PURCHASE.order(poId));
      if (request !== poRequest.current) return;
      setPoInfo(order);
      setStagedLine(null);
      setEditableRowKey(null);
      setHead(current => ({ ...current, poId: String(poId), supplierId: String(order.supplier?.id ?? order.supplierId ?? '') }));
      const pendingById = new Map(order.lines.map(line => [String(line.id), line]));
      if (replaceLines) setLines(order.lines.filter(hasPendingQty).map(fromPoLine));
      else setLines(current => current.map(line => {
        const poLine = line.poLineId ? pendingById.get(line.poLineId) : null;
        return poLine ? { ...line, poQty: poLine.qty, previouslyReceived: poLine.receivedQty, pending: poLine.pendingQty, poRate: poLine.rate } : line;
      }));
    } catch (error) { if (request === poRequest.current) toastError('GRN', error, 'Could not load the PO.'); }
    finally { if (request === poRequest.current) setLoadingPo(false); }
  }, [api]);
  useEffect(() => {
    if (head.poId) loadPo(head.poId, !grn);
    return invalidatePo;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const values = lines.map(line => lineValue({ qty: toNumber(line.receivedQty) - toNumber(line.rejectedQty), rate: line.rate, discountPercent: line.discountPercent, taxPercent: line.taxPercent }));
  const totals = sumValues(values);
  const excess = lines.some(line => line.pending !== null && toNumber(line.receivedQty) - toNumber(line.rejectedQty) > toNumber(line.pending) + 1e-9);
  const supplier = source === 'po' ? poInfo?.supplier || grn?.supplier : suppliers.find(item => String(item.id) === head.supplierId);
  const lineFields = [
    ...(stagedLine?.purchaseUnit ? [
      ['units', stagedLine.purchaseUnit],
      ['caseQty', `${stagedLine.purchaseUnit} Qty`, { readOnly: true }],
    ] : []),
    ['receivedQty', 'Received Qty'],
    ['freeQty', 'Free'], ['rate', 'Basic Cost'], ['cost', 'Cost Price'], ['mrp', 'MRP'], ['salePrice', 'Sale Price'], ['discountPercent', 'Disc %'],
  ];

  const save = async post => {
    if (loadingPo || busy) return;
    if (!head.supplierId) { toastError('GRN', null, source === 'po' ? 'Select the purchase order.' : 'Select the supplier.'); return; }
    if (!lines.length) { toastError('GRN', null, 'Add at least one product.'); return; }
    for (const line of lines) {
      const priceError = linePriceError(line);
      if (priceError) { toastError('GRN', null, `${line.productName}: ${priceError}`); return; }
      if (toNumber(line.rejectedQty) > toNumber(line.receivedQty)) { toastError('GRN', null, `${line.productName}: rejected cannot be more than received.`); return; }
      if (toNumber(line.rejectedQty) > 0 && !line.rejectionReason.trim()) { toastError('GRN', null, `${line.productName}: give the rejection reason.`); return; }
    }
    if (head.invoiceAvailable && (!head.supplierInvoiceNo.trim() || !head.supplierInvoiceDate)) { toastError('GRN', null, 'Enter the supplier invoice number and date.'); return; }
    if (excess && !isAdmin && post) { toastError('GRN', null, 'More than the pending PO quantity is being received. Save it as a draft and ask an admin to post it.'); return; }
    if (excess && isAdmin && post && !head.excessReason.trim()) { toastError('GRN', null, 'Give a reason for receiving more than ordered.'); return; }
    const run = async () => {
      setBusy(post ? 'post' : 'save');
      try {
        const body = {
          ...head, poId: source === 'po' ? head.poId : null, post,
          lines: lines.map(line => ({
            poLineId: line.poLineId, variantId: String(line.variantId), receivedQty: toNumber(line.receivedQty), rejectedQty: toNumber(line.rejectedQty),
            rejectionReason: line.rejectionReason || null, freeQty: toNumber(line.freeQty), rate: toNumber(line.rate), mrp: toNumber(line.mrp),
            salePrice: toNumber(line.salePrice),
            discountPercent: toNumber(line.discountPercent), batchNo: line.batchNo || null, expiryDate: line.expiryDate || null,
            purchaseUnit: line.purchaseUnit || null, caseQty: toNumber(line.caseQty) > 0 ? toNumber(line.caseQty) : 1,
          })),
        };
        const response = await api.post(grn ? PURCHASE.grn(grn.id) : PURCHASE.grns, body);
        toastOk('GRN', `${response.data.number} ${post ? 'posted — stock updated' : 'saved as draft'}.`);
        onDone(response.data.id);
      } catch (error) { toastError('GRN', error, 'Could not save the GRN.'); }
      finally { setBusy(''); }
    };
    if (!post) { run(); return; }
    const units = lines.reduce((sum, line) => sum + toNumber(line.receivedQty) - toNumber(line.rejectedQty) + toNumber(line.freeQty), 0);
    Alert.alert('Post GRN', `Add ${qty(units)} ${units === 1 ? 'unit' : 'units'} to stock? A posted GRN cannot be edited.`, [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: run }]);
  };

  return (
    <KeyboardAvoidingView style={grnEditorStyles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onTouchEnd={() => changeEditableRow(null)}>
      <View style={grnEditorStyles.content}>
        {excess && !editingCell && !editingEntry ? (
          <View>
            <Text style={styles.warn}>Some products are received above the pending PO quantity.{isAdmin ? ' Give a reason to allow it.' : ' Only an admin can post this.'}</Text>
            {isAdmin ? <Field label="Reason for excess receipt" value={head.excessReason} onChangeText={value => set('excessReason', value)} maxLength={255} style={grnEditorStyles.excessReason} /> : null}
          </View>
        ) : null}
        <Card style={[viewStyles.card, (editingCell || editingEntry) && grnEditorStyles.hidden]}>
          <PurchaseViewSection title={detailsOpen ? (grn ? `Edit ${grn.number}` : 'Receipt Details') : supplier?.name || 'Receipt Details'}
            icon="clipboard-text-outline" expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            <ScrollView style={{ maxHeight: Math.max(88, height * 0.32) }} contentContainerStyle={grnEditorStyles.detailsContent}
              nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {!grn ? <Choice options={[{ value: 'po', label: 'Against a Purchase Order' }, { value: 'direct', label: 'Without Purchase Order' }]} value={source} onChange={changeSource} /> : null}
              <View style={grnEditorStyles.fields}>
                {source === 'po' ? (
                  <Select label="Purchase Order" required value={head.poId} options={openPos} onChange={value => loadPo(value, true)} disabled={!!grn}
                    placeholder={loadingPo ? 'Loading purchase order…' : 'Select an approved PO'} style={grnEditorStyles.source} />
                ) : (
                  <Select label="Supplier" required value={head.supplierId} options={supplierOptions} selectedDetail={supplier?.gstin}
                    placeholder="Select supplier" onChange={value => { setStagedLine(null); set('supplierId', value); }}
                    disabled={!!grn} style={grnEditorStyles.source} triggerStyle={grnEditorStyles.supplierTrigger} />
                )}
                {source === 'po' ? <Field label="Supplier" value={supplier?.name || ''} placeholder="Select a purchase order first"
                  editable={false} accessibilityState={{ disabled: true }} style={grnEditorStyles.source} /> : null}
                <DateField label="GRN Date" required value={head.date} onChange={value => set('date', value)} style={grnEditorStyles.field} />
                <Field label="Vehicle Number" value={head.vehicleNo} onChangeText={value => set('vehicleNo', value.toUpperCase())}
                  maxLength={30} autoCapitalize="characters" style={grnEditorStyles.vehicle} />
                <Field label="Remarks" value={head.remarks} onChangeText={value => set('remarks', value)} multiline maxLength={2000}
                  style={grnEditorStyles.remarks} inputStyle={grnEditorStyles.remarksInput} />
              </View>
              <View style={grnEditorStyles.options}>
                <View style={[styles.inline, grnEditorStyles.option]}>
                  <Switch
                    accessibilityLabel="Update Prices in Product Master"
                    value={head.updateProductMasterPrices}
                    onValueChange={value => set('updateProductMasterPrices', value)}
                  />
                  <Text style={styles.cell}>Update Prices in Product Master</Text>
                </View>
                <View style={[styles.inline, grnEditorStyles.option]}><Switch accessibilityLabel="Credit note expected" value={head.creditNoteExpected} onValueChange={value => set('creditNoteExpected', value)} /><Text style={styles.cell}>Credit note expected</Text></View>
                <View style={[styles.inline, grnEditorStyles.option]}><Switch accessibilityLabel="Supplier invoice received" value={head.invoiceAvailable} onValueChange={value => set('invoiceAvailable', value)} /><Text style={styles.cell}>Supplier invoice received</Text></View>
                <View style={[grnEditorStyles.invoiceFields, !head.invoiceAvailable && grnEditorStyles.inactiveInvoiceFields]}
                  pointerEvents={head.invoiceAvailable ? 'auto' : 'none'} accessibilityElementsHidden={!head.invoiceAvailable}
                  importantForAccessibility={head.invoiceAvailable ? 'auto' : 'no-hide-descendants'}>
                  <Field label="Supplier Invoice No" required value={head.supplierInvoiceNo} onChangeText={value => set('supplierInvoiceNo', value)}
                    editable={head.invoiceAvailable} maxLength={50} style={grnEditorStyles.invoiceField} />
                  <DateField label="Supplier Invoice Date" required value={head.supplierInvoiceDate} onChange={value => set('supplierInvoiceDate', value)}
                    disabled={!head.invoiceAvailable} style={grnEditorStyles.invoiceField} />
                </View>
              </View>
            </ScrollView>
          </PurchaseViewSection>
        </Card>
        <Card style={grnEditorStyles.products}>
          <Table rows={lines} keyOf={line => line.key} numbered scrollRows scrollColumns scrollToNewRow loading={loadingPo}
            onCellEditingChange={setEditingCell} editableRowKey={editableRowKey}
            onRowPress={line => changeEditableRow(line.key === editableRowKey ? null : line.key)}
            onTouchEnd={event => event.stopPropagation()}
            empty={source === 'po' && !head.poId ? 'Select a purchase order to load its pending products.' : 'Add the products received.'}
            columns={[
              { ...productColumn({ showVariantDetails: true }), width: 220 },
              {
                key: 'receivedQty', title: 'Received Qty', width: 112, align: 'center', keep: true, startRightGroup: true,
                render: line => <CellInput value={line.receivedQty} onChange={value => edit(line, 'receivedQty', value)} width={64} align="center" />
              },
              inputColumn({ key: 'free', title: 'Free', value: line => line.freeQty, onChange: (line, value) => setLine(line.key, 'freeQty', value), width: 56, priority: 99 }),
              rateColumn({ edit, inline: true }),
              inputColumn({ key: 'mrp', title: 'MRP', value: line => line.mrp, onChange: (line, value) => setLine(line.key, 'mrp', value), width: 84, keep: true }),
              inputColumn({ key: 'salePrice', title: 'Sale Price', value: line => line.salePrice, onChange: (line, value) => setLine(line.key, 'salePrice', value), width: 84, priority: 0 }),
              inputColumn({ key: 'disc', title: 'Disc %', value: line => line.discountPercent, onChange: (line, value) => setLine(line.key, 'discountPercent', value), width: 56 }),
              { key: 'gstPercent', title: 'GST %', width: 54, align: 'right', render: line => `${qty(line.taxPercent)}%` },
              { key: 'gstValue', title: 'GST Value', width: 84, align: 'right', render: (_line, index) => money(values[index].tax) },
              { key: 'taxable', title: 'Taxable Amount', width: 102, align: 'right', render: (_line, index) => money(values[index].taxable) },
              inputColumn({ key: 'rejectedQty', title: 'Rejected Qty', value: line => line.rejectedQty, onChange: (line, value) => setLine(line.key, 'rejectedQty', value), width: 72, priority: 98 }),
              { key: 'acceptedQty', title: 'Accepted Qty', width: 112, align: 'center', render: line => qty(Math.max(toNumber(line.receivedQty) - toNumber(line.rejectedQty), 0)) },
              {
                key: 'purchaseUnit', title: 'Purchase Unit', width: 112, align: 'center', render: line => line.purchaseUnit ? (
                  <View style={styles.inline}>
                    <CellInput value={line.units} onChange={value => edit(line, 'units', value)} width={64} align="center" />
                    <Text style={styles.unitLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{line.purchaseUnit}</Text>
                  </View>
                ) : null
              },
              { key: 'caseQty', title: 'Case Qty', width: 112, align: 'center', render: line => line.purchaseUnit ? qty(line.caseQty) : null },
              {
                key: 'batchNo', title: 'Batch', width: 110, priority: 96, render: line => (
                  <CellInput value={line.batchNo} onChange={value => setLine(line.key, 'batchNo', value)} keyboardType="default" align="left" maxLength={50} width={110} placeholder="Batch no" />
                )
              },
              {
                key: 'expiryDate', title: 'Expiry', width: 152, priority: 95, render: line => line.key === editableRowKey ? (
                  <DateField value={line.expiryDate} onChange={value => setLine(line.key, 'expiryDate', value)} allowFuture allowClear style={{ marginBottom: 0, width: '100%' }} />
                ) : line.expiryDate
              },
              {
                key: 'rejectionReason', title: 'Rejection Reason', width: 160, priority: 100, render: line => line.key === editableRowKey && toNumber(line.rejectedQty) > 0 ? (
                  <CellInput value={line.rejectionReason} onChange={value => setLine(line.key, 'rejectionReason', value)} keyboardType="default" align="left" maxLength={255} width={160} placeholder="Why rejected" />
                ) : line.rejectionReason
              },
              { key: 'amount', title: 'Amount', width: 108, align: 'right', pinRight: true, render: (_line, index) => <Text style={styles.cellStrong}>{money(values[index].total)}</Text> },
              { ...removeColumn(line => setLines(current => current.filter(item => item.key !== line.key))), pinRight: true },
            ]}
            selectedDetailColumn="receivedQty"
            detail={line => line.key === editableRowKey && source === 'po' && line.poQty != null ? (
              <>
                <Detail label="Ordered">{qty(line.poQty)}</Detail>
                {line.previouslyReceived != null ? <Detail label="Previously Received">{qty(line.previouslyReceived)}</Detail> : null}
                {line.pending != null ? <Detail label="Pending">{qty(line.pending)}</Detail> : null}
              </>
            ) : null} />
        </Card>
      </View>
      {source === 'direct' ? (
        <View style={[grnEditorStyles.productEntry, editingCell && grnEditorStyles.hidden]}>
          <PurchaseProductEntry supplierId={head.supplierId} disabledHint="Select a supplier first" onInputFocusChange={setEditingEntry} useNumericKeypad
            keypadTopInset={top + 88} fitQuantityFields={!!stagedLine?.purchaseUnit}
            lines={lines} stagedLine={stagedLine} fields={lineFields}
            onPick={pickProduct} onClear={() => setStagedLine(null)} onAdd={addStagedLine}
            onChange={(key, value) => setStagedLine(current => current ? editLine(current, key, value, 'receivedQty') : current)} />
        </View>
      ) : null}
      <ScrollView horizontal style={[grnEditorStyles.footerScroll, (editingCell || editingEntry) && grnEditorStyles.hidden]} contentContainerStyle={[styles.actions, viewStyles.actions, grnEditorStyles.footer]}
        keyboardShouldPersistTaps="handled">
        {lines.length && !editingCell ? (
          <Totals compact style={grnEditorStyles.footerTotals} rows={[['Taxable Amount', totals.taxable], ['GST', totals.tax], ['Total GRN Amount', round(totals.taxable + totals.tax), true]]} />
        ) : null}
        <Btn label="Cancel" kind="secondary" onPress={onCancel} />
        <Btn label="Save draft" kind="secondary" icon="content-save-outline" busy={busy === 'save'} disabled={!!busy || loadingPo} onPress={() => save(false)} />
        <Btn label="Save & post to stock" icon="package-down" busy={busy === 'post'} disabled={!!busy || loadingPo} onPress={() => save(true)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const round = value => Math.round(value * 100) / 100;
const grnEditorStyles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  content: { flex: 1, minHeight: 0, paddingHorizontal: 14, paddingBottom: 4, gap: 10 },
  excessReason: { marginTop: 8, marginBottom: 0 },
  productEntry: { flexShrink: 0, paddingHorizontal: 14, paddingTop: 6 },
  products: { flex: 1, minHeight: 0, paddingTop: 0, paddingHorizontal: 0, paddingBottom: 6, borderColor: 'var(--border-color)', overflow: 'hidden' },
  detailsContent: { paddingTop: 8 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8, paddingVertical: 6 },
  field: { flexBasis: 132, flexGrow: 1, maxWidth: '100%', marginBottom: 0 },
  source: { flexBasis: 230, flexGrow: 2, maxWidth: '100%', marginBottom: 0 },
  vehicle: { flexBasis: 104, flexGrow: 0.5, maxWidth: '100%', marginBottom: 0 },
  remarks: { flexBasis: 203, flexGrow: 1.5, maxWidth: '100%', marginBottom: 0 },
  remarksInput: { minHeight: 42 },
  supplierTrigger: { height: 42, paddingVertical: 2 },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 12, rowGap: 6 },
  option: { minHeight: 42 },
  invoiceFields: { flexDirection: 'row', flexBasis: 300, flexGrow: 1, maxWidth: '100%', gap: 8 },
  inactiveInvoiceFields: { opacity: 0 },
  invoiceField: { flex: 1, minWidth: 0, marginBottom: 0 },
  footerScroll: { flexGrow: 0 },
  footer: { flexGrow: 1, flexWrap: 'nowrap', alignItems: 'center' },
  footerTotals: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 14, minWidth: 0, marginTop: 0, marginRight: 'auto', paddingRight: 8 },
});

function GrnView({ id, onEdit, onBack }) {
  const api = usePurchaseApi();
  const canOpen = useCanOpen();
  const store = useStore();
  const isAdmin = useIsAdmin();
  const navigation = useNavigation();
  const { height } = useWindowDimensions();
  const [grn, setGrn] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [documentsOpen, setDocumentsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const load = useCallback(async () => {
    try { setGrn(await api.get(PURCHASE.grn(id))); }
    catch (error) { toastError('GRN', error, 'Could not load the GRN.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  if (!grn) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const post = () => Alert.alert('Post GRN', 'Add these goods to stock? A posted GRN cannot be edited.', [{ text: 'Go back', style: 'cancel' }, {
    text: 'Post', onPress: async () => {
      setBusy(true);
      try { await api.post(PURCHASE.grnAction(id, 'post')); toastOk('GRN', `${grn.number} posted — stock updated.`); await load(); }
      catch (error) { toastError('GRN', error, 'Could not post the GRN.'); }
      finally { setBusy(false); }
    }
  }]);
  const cancel = async reason => {
    try { await api.post(PURCHASE.grnAction(id, 'cancel'), { reason }); toastOk('GRN', `${grn.number} cancelled.`); setCancelling(false); await load(); }
    catch (error) { toastError('GRN', error, 'Could not cancel the GRN.'); }
  };
  const t = grn.totals, posted = grn.status === 'posted', draft = grn.status === 'draft';
  const canInvoice = posted && canOpen('PurchaseInvoiceScreen', 'add') && grn.lines.some(line => line.invoiceableQty > 0);
  const canReturn = posted && canOpen('PurchaseReturnScreen', 'add') && grn.lines.some(line => line.returnableQty > 0 || line.rejectedReturnableQty > 0);
  const untouched = grn.lines.every(line => !line.invoicedQty && !line.returnedQty);
  const canCancel = draft || (posted && isAdmin && untouched);
  const hasMoreActions = canCancel || (canInvoice && canReturn);
  const tableHeight = Math.min(380, Math.max(150, height * 0.45), 52 + Math.max(1, grn.lines.length) * 76);
  const openReturn = () => navigation.navigate('PurchaseReturnScreen', { open: 'new', grnId: String(grn.id), at: Date.now() });
  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={viewStyles.content} nestedScrollEnabled>
        <Card style={viewStyles.card}>
          <View style={viewStyles.heading}>
            <Text numberOfLines={2} style={[styles.cardTitle, viewStyles.headingTitle]}>{[grn.number, grn.supplier?.name].filter(Boolean).join(' · ')}</Text>
            <View style={[styles.inline, { flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: '50%' }]}>
              <Badge status={grn.status} />
              {grn.invoiceStatus ? <Badge status={grn.invoiceStatus} /> : null}
            </View>
          </View>
          <View style={viewStyles.infoRow}>
            <Info inline label="GRN Date" value={grn.date} style={viewStyles.info} />
            <Info inline label="Purchase Order" value={grn.poNumber || 'Without PO'} style={viewStyles.info} />
            <Info inline label="Supplier Invoice" value={grn.invoiceAvailable ? [grn.supplierInvoiceNo, grn.supplierInvoiceDate].filter(Boolean).join(' · ') : 'Not received yet'} style={viewStyles.info} />
          </View>
          {grn.creditNoteExpected ? <Text style={styles.warn}>A credit note is expected from the supplier for this receipt.</Text> : null}
          <PurchaseViewSection title="Receipt Details" icon="clipboard-text-outline" expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            <View style={viewStyles.infoRow}>
              <Info label="GSTIN" value={grn.supplier?.gstin} style={viewStyles.info} />
              <Info label="Received by" value={grn.receivedBy} style={viewStyles.info} />
              <Info label="Vehicle" value={grn.vehicleNo} style={viewStyles.info} />
              {grn.statusReason ? <Info label="Cancel reason" value={grn.statusReason} style={viewStyles.info} /> : null}
              {grn.remarks ? <Info label="Remarks" value={grn.remarks} style={viewStyles.info} /> : null}
              {grn.excessReason ? <Info label="Excess receipt reason" value={grn.excessReason} style={viewStyles.info} /> : null}
            </View>
          </PurchaseViewSection>
        </Card>
        <Card style={viewStyles.products}>
          <View style={{ height: tableHeight }}>
            <Table rows={grn.lines} numbered scrollRows empty="No products."
              columns={[
                productColumn({ showVariantDetails: true }),
                qtyViewColumn({ title: 'Received', value: line => line.receivedQty, sub: line => (line.rejectedQty ? `${qty(line.acceptedQty)} accepted` : null) }),
                { key: 'rate', title: 'Basic Cost', width: 84, align: 'right', render: line => money(line.rate) },
                { key: 'cost', title: 'Cost Price', width: 84, align: 'right', render: line => money(costPriceOf(line.rate, line.taxPercent)) },
                discViewColumn(),
                { key: 'gstPercent', title: 'GST %', width: 54, align: 'right', render: line => `${qty(line.taxPercent)}%` },
                { key: 'gstValue', title: 'GST Value', width: 78, align: 'right', render: line => line.tax == null ? '—' : money(line.tax) },
                { key: 'taxable', title: 'Taxable Amount', width: 100, align: 'right', render: line => money(line.taxable) },
                { key: 'total', title: 'Amount', width: 100, align: 'right', keep: true, render: line => <Text style={styles.cellStrong}>{money(line.total)}</Text> },
                { key: 'billed', title: 'Billed / returned', width: 92, align: 'right', render: line => `${qty(line.invoicedQty)} / ${qty(line.returnedQty)}` },
              ]}
              detail={line => line.batchNo || line.expiryDate || toNumber(line.mrp) > 0 || line.salePrice != null || toNumber(line.rejectedQty) > 0 ? (
                <>
                  {line.batchNo ? <Detail label="Batch">{line.batchNo}</Detail> : null}
                  {line.expiryDate ? <Detail label="Expiry">{line.expiryDate}</Detail> : null}
                  {toNumber(line.mrp) > 0 ? <Detail label="MRP">{money(line.mrp)}</Detail> : null}
                  {line.salePrice != null ? <Detail label="Sale Price">{money(line.salePrice)}</Detail> : null}
                  {toNumber(line.rejectedQty) > 0 ? <Text style={[styles.cell, { color: C.danger }]}>Rejected {qty(line.rejectedQty)}{line.rejectionReason ? ` — ${line.rejectionReason}` : ''}</Text> : null}
                </>
              ) : null} />
          </View>
          <Totals compact style={viewStyles.totals} rows={[['Taxable Amount', t.taxable], ['GST', t.tax], ['Total GRN Amount', t.total, true]]} />
        </Card>
        {grn.invoices.length || grn.returns.length ? (
          <Card style={viewStyles.history}>
            <PurchaseViewSection title="Linked Documents" icon="link-variant" expanded={documentsOpen} onToggle={() => setDocumentsOpen(open => !open)}>
              {grn.invoices.map(item => <Text key={`i${item.id}`} style={styles.cell}>Invoice {item.number} ({item.supplierInvoiceNo}) · {STATUS[item.status]?.label || item.status}</Text>)}
              {grn.returns.map(item => <Text key={`r${item.id}`} style={styles.cell}>Return {item.number} · {STATUS[item.status]?.label || item.status}</Text>)}
            </PurchaseViewSection>
          </Card>
        ) : null}
      </ScrollView>
      {hasMoreActions && moreOpen ? (
        <View style={[styles.actions, viewStyles.actions]}>
          {canInvoice && canReturn ? <Btn label="Return goods" kind="secondary" icon="keyboard-return" onPress={openReturn} /> : null}
          {canCancel ? <Btn label="Cancel GRN" kind="danger" icon="cancel" onPress={() => { setMoreOpen(false); setCancelling(true); }} /> : null}
        </View>
      ) : null}
      <View style={[styles.actions, viewStyles.actions]}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        <Btn label="Print / share" kind="secondary" icon="share-variant-outline" onPress={() => sharePdf(grnHtml(grn, store), grn.number)} />
        {hasMoreActions ? <Btn label={moreOpen ? 'Less' : 'More'} kind="secondary" icon={moreOpen ? 'chevron-down' : 'dots-horizontal'} onPress={() => setMoreOpen(open => !open)} /> : null}
        {draft ? <Btn label="Edit" kind="secondary" icon="pencil-outline" onPress={() => onEdit(grn)} /> : null}
        {draft ? <Btn label="Post to stock" icon="package-down" busy={busy} onPress={post} /> : null}
        {canReturn && !canInvoice ? <Btn label="Return goods" icon="keyboard-return" onPress={openReturn} /> : null}
        {canInvoice ? <Btn label="Enter purchase invoice" icon="file-document-outline" onPress={() => navigation.navigate('PurchaseInvoiceScreen', { open: 'new', grnId: String(grn.id), at: Date.now() })} /> : null}
      </View>
      <ReasonModal visible={cancelling} title={`Cancel ${grn.number}`} message={posted ? `Stock added by this GRN will be taken back out${grn.poId ? ' and the PO quantity reopened' : ''}.` : undefined} onClose={() => setCancelling(false)} onConfirm={cancel} />
    </View>
  );
}

export default function GrnScreen() {
  const route = useRoute();
  const params = route.params || {};
  const [view, setView] = useState({ mode: 'list' });
  const [listKey, setListKey] = useState(0);
  useEffect(() => {
    if (params.open === 'new') setView({ mode: 'edit', grn: null, poId: params.poId || null });
    else if (params.openId) setView({ mode: 'view', id: params.openId });
    else { setView({ mode: 'list' }); setListKey(key => key + 1); }
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const toList = useCallback(() => { setView({ mode: 'list' }); setListKey(key => key + 1); }, []);
  usePurchaseBack(useCallback(() => backFromView(view.mode, toList), [view.mode, toList]));
  return (
    <Screen title={view.mode === 'list' ? 'Goods Receipt Note (GRN)' : 'Goods Receipt Note'} subtitle={view.mode === 'list' ? 'Goods received from suppliers; posting adds them to stock' : undefined}>
      {view.mode === 'list' ? <GrnList key={listKey} initial={{ status: params.status, pendingInvoice: params.pendingInvoice }} onOpen={id => setView({ mode: 'view', id })} onNew={() => setView({ mode: 'edit', grn: null })} /> : null}
      {view.mode === 'edit' ? <GrnEditor key={view.grn?.id || `new-${view.poId || ''}`} grn={view.grn} initialPoId={view.poId} onCancel={() => (view.grn ? setView({ mode: 'view', id: view.grn.id }) : toList())} onDone={id => setView({ mode: 'view', id })} /> : null}
      {view.mode === 'view' ? <GrnView key={String(view.id)} id={view.id} onBack={toList} onEdit={grn => setView({ mode: 'edit', grn })} /> : null}
    </Screen>
  );
}
