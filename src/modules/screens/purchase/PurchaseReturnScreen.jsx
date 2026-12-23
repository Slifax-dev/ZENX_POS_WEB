import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, useWindowDimensions, View } from '../../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import { Icon } from '../../browser'
import { costPriceOf, editLine, lineValue, money, PURCHASE, qty, reasonLabel, RETURN_REASONS, round2, sumValues, todayText, toNumber, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { purchaseReturnHtml, sharePdf } from '../../purchase/documents';
import { amountColumn, gstColumn, inputColumn, productColumn, qtyViewColumn, rateColumn, rateViewColumn, removeColumn } from '../../purchase/lineColumns';
import { backFromView, Badge, Btn, C, Card, CellInput, Choice, DateField, Field, Info, ProductPicker, purchaseListStyles as listStyles, PurchaseViewSection, purchaseViewStyles as viewStyles, ReasonModal, Screen, Select, styles, supplierGstinColumn, Table, toastError, toastOk, Toolbar, Totals, useSupplierOptions, usePurchaseBack, useCanOpen } from '../../purchase/ui';

const STATUSES = [{ value: '', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'pending_debit_note', label: 'Pending debit note' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }];

function ReturnList({ onOpen, onNew }) {
  const api = usePurchaseApi();
  const { options: supplierOptions, suppliers } = useSupplierOptions();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [supplierId, setSupplierId] = useState(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.returns, { page, search: query, status, ...(supplierId ? { supplierId } : {}) });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
    } catch (error) { toastError('Purchase returns', error, 'Could not load returns.'); }
    finally { setLoading(false); }
  }, [api, query, status, supplierId]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  return (
    <View style={listStyles.screen}>
      <Toolbar style={listStyles.toolbar} search={search} onSearch={text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); }} placeholder="PRN number"
        statuses={STATUSES} status={status} onStatus={setStatus}
        extra={<Select value={supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={setSupplierId} style={listStyles.supplierFilter} />}
        onNew={onNew} newLabel="New return" />
      <View style={listStyles.table}>
        <Table virtualized numbered="Sl No" rows={rows} loading={loading && !rows.length} onRowPress={row => onOpen(row.id)} empty="No purchase returns."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'number', title: 'PRN No', width: 100, keep: true, render: row => <Text style={styles.cellStrong}>{row.number}</Text> },
            { key: 'date', title: 'Return date', width: 90 },
            { key: 'supplier', title: 'Supplier', minWidth: 110, flex: 2, keep: true, render: row => <Text style={styles.cell}>{row.supplierName}</Text> },
            supplierGstinColumn(suppliers),
            { key: 'grn', title: 'GRN', minWidth: 120, render: row => row.grnNumber || 'Direct' },
            { key: 'reason', title: 'Reason', render: row => reasonLabel(RETURN_REASONS, row.returnReason) },
            { key: 'qty', title: 'Qty', align: 'right', render: row => qty(row.totalQty) },
            { key: 'amount', title: 'Return value', width: 100, align: 'right', priority: 2, render: row => <Text style={styles.cellStrong}>{money(row.totalAmount)}</Text> },
            { key: 'status', title: 'Status', minWidth: 128, flex: 1, align: 'center', priority: 0, render: row => <View><Badge status={row.status} /></View> },
          ]} />
      </View>
    </View>
  );
}

function ReturnEditor({ prn, initialGrnId, onDone, onCancel }) {
  const { height, width } = useWindowDimensions();
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { options: supplierOptions } = useSupplierOptions();
  const [source, setSource] = useState(prn ? (prn.grnId ? 'grn' : 'direct') : 'grn');
  const [grns, setGrns] = useState([]);
  const [grn, setGrn] = useState(null);
  const [head, setHead] = useState(() => ({ grnId: prn?.grnId ? String(prn.grnId) : initialGrnId || null, supplierId: prn?.supplier ? String(prn.supplier.id) : null, date: prn?.date || todayText(), returnReason: prn?.returnReason || 'damaged', debitNoteRequired: prn ? prn.debitNoteRequired : true, remarks: prn?.remarks || '' }));
  const [lines, setLines] = useState(() => (prn && !prn.grnId ? prn.lines.map(line => ({ key: String(line.id), grnLineId: null, variantId: line.variantId, productName: line.productName, productCode: line.productCode, returnQty: String(line.returnQty), rejectedQty: '0', rate: String(line.rate), cost: String(costPriceOf(line.rate, line.taxPercent)), discountPercent: String(line.discountPercent), taxPercent: line.taxPercent, batchNo: line.batchNo || '' })) : []));
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [editingCell, setEditingCell] = useState(false);
  const set = (key, value) => setHead(current => ({ ...current, [key]: value }));
  const setLine = (key, field, value) => setLines(current => current.map(line => (line.key === key ? editLine(line, field, value, 'returnQty') : line)));
  const edit = (line, field, value) => setLine(line.key, field, value);

  useEffect(() => {
    api.get(PURCHASE.grns, { status: 'posted', page: 1 })
      .then(data => setGrns((data?.rows || []).map(row => ({ value: String(row.id), label: `${row.number} · ${row.supplierName}`, sub: `${row.date}${row.supplierInvoiceNo ? ` · bill ${row.supplierInvoiceNo}` : ''}` }))))
      .catch(error => toastError('Purchase return', error, 'Could not load GRNs.'));
  }, [api]);
  const loadGrn = useCallback(async grnId => {
    try {
      const detail = await api.get(PURCHASE.grn(grnId));
      setGrn(detail);
      setHead(current => ({ ...current, grnId: String(grnId), supplierId: String(detail.supplier?.id || '') }));
      const saved = new Map((prn?.lines || []).map(line => [String(line.grnLineId), line]));
      setLines(detail.lines.filter(line => line.returnableQty > 0 || line.rejectedReturnableQty > 0 || saved.has(String(line.id))).map(line => {
        const mine = saved.get(String(line.id));
        return {
          key: String(line.id), grnLineId: String(line.id), variantId: line.variantId, productName: line.productName, productCode: line.productCode, accepted: line.acceptedQty, returned: line.returnedQty,
          returnable: line.returnableQty, rejectedReturnable: line.rejectedReturnableQty, returnQty: String(mine ? mine.returnQty : 0), rejectedQty: String(mine ? mine.rejectedQty : line.rejectedReturnableQty),
          grnRate: line.rate, rate: String(mine ? mine.rate : line.rate), cost: String(costPriceOf(mine ? mine.rate : line.rate, line.taxPercent)), discountPercent: String(mine ? mine.discountPercent : line.discountPercent), taxPercent: line.taxPercent, batchNo: line.batchNo || '',
        };
      }));
    } catch (error) { toastError('Purchase return', error, 'Could not load the GRN.'); }
  }, [api, prn]);
  useEffect(() => { if (source === 'grn' && head.grnId) loadGrn(head.grnId); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const included = lines.filter(line => toNumber(line.returnQty) > 0 || toNumber(line.rejectedQty) > 0);
  const values = lines.map(line => lineValue({ qty: line.returnQty, rate: line.rate, discountPercent: line.discountPercent, taxPercent: line.taxPercent }));
  const totals = sumValues(values);
  const save = async post => {
    if (!head.supplierId) { toastError('Purchase return', null, source === 'grn' ? 'Select the GRN.' : 'Select the supplier.'); return; }
    if (!included.length) { toastError('Purchase return', null, 'Enter a return quantity for at least one product.'); return; }
    for (const line of included) {
      if (line.grnLineId && toNumber(line.returnQty) > line.returnable + 1e-9) { toastError('Purchase return', null, `${line.productName}: only ${qty(line.returnable)} can be returned from stock.`); return; }
      if (line.grnLineId && toNumber(line.rejectedQty) > line.rejectedReturnable + 1e-9) { toastError('Purchase return', null, `${line.productName}: only ${qty(line.rejectedReturnable)} rejected can be returned.`); return; }
    }
    const run = async () => {
      setBusy(post ? 'post' : 'save');
      try {
        const body = {
          supplierId: head.supplierId, grnId: source === 'grn' ? head.grnId : null, date: head.date, returnReason: head.returnReason, debitNoteRequired: head.debitNoteRequired, remarks: head.remarks, post,
          lines: included.map(line => ({ grnLineId: line.grnLineId, variantId: String(line.variantId), returnQty: toNumber(line.returnQty), rejectedQty: toNumber(line.rejectedQty), rate: line.grnLineId && Math.abs(toNumber(line.rate) - line.grnRate) < 0.0005 ? null : toNumber(line.rate), discountPercent: line.grnLineId ? null : toNumber(line.discountPercent), batchNo: line.batchNo || null })),
        };
        const response = await api.post(prn ? PURCHASE.return(prn.id) : PURCHASE.returns, body);
        toastOk('Purchase return', `${response.data.number} ${post ? 'posted — stock reduced' : 'saved as draft'}.`);
        onDone(response.data.id);
      } catch (error) { toastError('Purchase return', error, 'Could not save the return.'); }
      finally { setBusy(''); }
    };
    if (!post) { run(); return; }
    const fromStock = included.reduce((sum, line) => sum + toNumber(line.returnQty), 0);
    Alert.alert('Post return', `${fromStock > 0 ? `Take ${qty(fromStock)} ${fromStock === 1 ? 'unit' : 'units'} out of stock` : 'Return the rejected goods'}${head.debitNoteRequired ? ` and raise a debit note for ${money(round2(totals.taxable + totals.tax))}` : ''}?`, [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: run }]);
  };
  return (
    <KeyboardAvoidingView style={returnStyles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={returnStyles.screen} contentContainerStyle={[viewStyles.content, editingCell && returnStyles.screen]} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        <Card style={[viewStyles.card, editingCell && returnStyles.hidden]}>
          <PurchaseViewSection title={prn ? `Edit ${prn.number}` : 'Return Details'} icon="clipboard-text-outline"
            expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            {!prn ? (
              <View style={returnStyles.sourceChoice}>
                <Choice options={[{ value: 'grn', label: 'From a GRN' }, ...(isAdmin ? [{ value: 'direct', label: 'Without GRN (admin)' }] : [])]}
                  value={source} onChange={value => { setSource(value); setLines([]); setGrn(null); setHead(current => ({ ...current, grnId: null, supplierId: null })); }} />
              </View>
            ) : null}
            <View style={returnStyles.fields}>
              {source === 'grn' ? (
                <Select label="GRN" required value={head.grnId} options={grns} onChange={loadGrn} disabled={!!prn} placeholder="Select a posted GRN" style={returnStyles.documentField} />
              ) : null}
              {source === 'grn' || prn ? (
                <Field label="Supplier" value={grn?.supplier?.name || prn?.supplier?.name || ''} editable={false}
                  accessibilityState={{ disabled: true }} style={returnStyles.documentField} />
              ) : (
                <Select label="Supplier" required value={head.supplierId} options={supplierOptions} searchFirst onChange={value => set('supplierId', value)} style={returnStyles.documentField} />
              )}
              <DateField label="Return date" required value={head.date} onChange={value => set('date', value)} style={returnStyles.compactField} />
            </View>
            <View style={returnStyles.fields}>
              <Select label="Return reason" required options={RETURN_REASONS} value={head.returnReason}
                onChange={value => set('returnReason', value)} style={returnStyles.compactField} />
              <View style={returnStyles.debitNoteField}>
                <Text style={styles.label}>Debit note</Text>
                <View style={returnStyles.switchControl}>
                  <Switch accessibilityLabel="Raise a debit note" value={head.debitNoteRequired} onValueChange={value => set('debitNoteRequired', value)} />
                </View>
              </View>
              <Field label="Remarks" value={head.remarks} onChangeText={value => set('remarks', value)}
                multiline maxLength={2000} style={returnStyles.documentField} inputStyle={returnStyles.remarksInput} />
            </View>
          </PurchaseViewSection>
        </Card>
        <Card style={[viewStyles.products, editingCell && returnStyles.screen]}>
          <Text style={[styles.hint, returnStyles.productHint, editingCell && returnStyles.hidden]}>"From stock" leaves stock when posted. "Rejected" returns goods already rejected on the GRN — they never entered stock and have no value on the debit note. Free goods are not returned here.</Text>
          <View style={editingCell ? returnStyles.screen : { height: returnTableHeight(height, lines.length) }}>
            <Table rows={lines} keyOf={line => line.key} numbered scrollRows scrollToNewRow empty={source === 'grn' ? 'Select a GRN.' : 'Add the products being returned.'}
              onCellEditingChange={setEditingCell}
              columns={[
                productColumn({ facts: line => [line.batchNo ? `Batch ${line.batchNo}` : null, source === 'grn' ? `kept ${qty(line.accepted)} · returned ${qty(line.returned)} · can return ${qty(line.returnable)}` : null] }),
                inputColumn({ key: 'returnQty', title: 'From stock', value: line => line.returnQty, onChange: (line, value) => setLine(line.key, 'returnQty', value), width: 72, keep: true }),
                ...(source === 'grn' ? [{ key: 'rejected', title: 'Rejected', width: 72, align: 'right', render: line => (line.rejectedReturnable > 0 || toNumber(line.rejectedQty) > 0 ? <CellInput value={line.rejectedQty} onChange={value => setLine(line.key, 'rejectedQty', value)} width={64} /> : '—') }] : []),
                rateColumn({ edit, inline: width >= 700, canEdit: line => !line.grnLineId || isAdmin }),
                gstColumn((_line, index) => values[index].tax),
                amountColumn((_line, index) => values[index]),
                ...(source === 'direct' ? [removeColumn(line => setLines(current => current.filter(item => item.key !== line.key)))] : []),
              ]} />
          </View>
        </Card>
        {source === 'direct' ? (
          <View style={[returnStyles.productEntry, editingCell && returnStyles.hidden]}>
            <Btn label="Add product" icon="plus" disabled={!head.supplierId} onPress={() => setPicking(true)} />
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.actions, viewStyles.actions, returnStyles.editorFooter, editingCell && returnStyles.hidden]}>
        <Totals compact style={returnStyles.footerTotals} rows={[['Taxable value', totals.taxable], ['GST', totals.tax], ['Return value', round2(totals.taxable + totals.tax), true]]} />
        <View style={returnStyles.footerActions}>
          <Btn label="Cancel" kind="secondary" onPress={onCancel} />
          <Btn label="Save draft" kind="secondary" icon="content-save-outline" busy={busy === 'save'} disabled={!!busy} onPress={() => save(false)} />
          <Btn label="Save & post" icon="keyboard-return" busy={busy === 'post'} disabled={!!busy} onPress={() => save(true)} />
        </View>
      </View>
      <ProductPicker visible={picking} supplierId={head.supplierId} exclude={lines.map(line => line.variantId)} onClose={() => setPicking(false)}
        onPick={product => { setLines(current => [...current, { key: `${product.variantId}-${Date.now()}`, grnLineId: null, variantId: product.variantId, productName: product.productName, productCode: product.productCode, returnQty: '1', rejectedQty: '0', rate: String(product.rate ?? 0), cost: String(costPriceOf(product.rate ?? 0, product.taxPercent)), discountPercent: '0', taxPercent: product.taxPercent, batchNo: '' }]); setPicking(false); }} />
    </KeyboardAvoidingView>
  );
}

const returnTableHeight = (height, count) => Math.min(380, Math.max(150, height * 0.45), 52 + Math.max(1, count) * 76);
const returnStyles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0 },
  hidden: { display: 'none' },
  sourceChoice: { paddingTop: 6 },
  productEntry: { alignSelf: 'flex-start' },
  productHint: { paddingHorizontal: 10, paddingVertical: 6 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 },
  documentField: { flexBasis: 180, flexGrow: 2, maxWidth: '100%', marginBottom: 0 },
  compactField: { flexBasis: 132, flexGrow: 1, maxWidth: '100%', marginBottom: 0 },
  debitNoteField: { flexBasis: 80 },
  switchControl: { minHeight: 42, justifyContent: 'center', alignItems: 'flex-start' },
  remarksInput: { minHeight: 42, maxHeight: 84 },
  editorFooter: { justifyContent: 'space-between', alignItems: 'center' },
  footerTotals: { alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, minWidth: 0, maxWidth: '100%', marginTop: 0 },
  footerActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, maxWidth: '100%', marginLeft: 'auto' },
});

function ReturnView({ id, onEdit, onBack }) {
  const { height } = useWindowDimensions();
  const api = usePurchaseApi();
  const canOpen = useCanOpen();
  const store = useStore();
  const isAdmin = useIsAdmin();
  const navigation = useNavigation();
  const [prn, setPrn] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const load = useCallback(async () => {
    try { setPrn(await api.get(PURCHASE.return(id))); }
    catch (error) { toastError('Purchase return', error, 'Could not load the return.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  if (!prn) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const post = () => Alert.alert('Post return', 'Take these goods out of stock?', [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: async () => {
    setBusy(true);
    try { await api.post(PURCHASE.returnAction(id, 'post')); toastOk('Purchase return', `${prn.number} posted — stock reduced.`); await load(); }
    catch (error) { toastError('Purchase return', error, 'Could not post.'); }
    finally { setBusy(false); }
  } }]);
  const cancel = async reason => {
    try { await api.post(PURCHASE.returnAction(id, 'cancel'), { reason }); toastOk('Purchase return', `${prn.number} cancelled.`); setCancelling(false); await load(); }
    catch (error) { toastError('Purchase return', error, 'Could not cancel.'); }
  };
  const t = prn.totals, posted = ['pending_debit_note', 'completed'].includes(prn.status);
  return (
    <View style={returnStyles.screen}>
      <ScrollView style={returnStyles.screen} contentContainerStyle={viewStyles.content} nestedScrollEnabled>
        <Card style={viewStyles.card}>
          <View style={viewStyles.heading}>
            <Text numberOfLines={2} style={[styles.cardTitle, viewStyles.headingTitle]}>{[prn.number, prn.supplier?.name].filter(Boolean).join(' · ')}</Text>
            <Badge status={prn.status} />
          </View>
          <View style={viewStyles.infoRow}>
            <Info inline label="Return date" value={prn.date} style={viewStyles.info} />
            <Info inline label="GRN / invoice" value={[prn.grnNumber, prn.invoiceNumber && `${prn.invoiceNumber} (${prn.supplierInvoiceNo})`].filter(Boolean).join(' · ') || 'Direct return'} style={viewStyles.info} />
            <Info inline label="Reason" value={reasonLabel(RETURN_REASONS, prn.returnReason)} style={viewStyles.info} />
          </View>
          <PurchaseViewSection title="Return Details" icon="clipboard-text-outline" expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}>
            <View style={viewStyles.infoRow}>
              <Info label="Debit note" value={prn.debitNoteRequired ? 'Required' : 'Not required'} style={viewStyles.info} />
              <Info label="Entered by" value={prn.createdBy} style={viewStyles.info} />
              <Info label={prn.status === 'cancelled' ? 'Cancel reason' : 'Remarks'} value={prn.status === 'cancelled' ? prn.statusReason : prn.remarks} style={viewStyles.info} />
            </View>
          </PurchaseViewSection>
        </Card>
        <Card style={viewStyles.products}>
          <View style={{ height: returnTableHeight(height, prn.lines.length) }}>
            <Table rows={prn.lines} numbered scrollRows
              columns={[
                productColumn({ facts: line => [line.batchNo ? `Batch ${line.batchNo}` : null, line.expiryDate ? `Exp ${line.expiryDate}` : null] }),
                qtyViewColumn({ key: 'stock', title: 'From stock', value: line => line.returnQty, sub: () => null }),
                { key: 'rejected', title: 'Rejected', width: 72, align: 'right', render: line => qty(line.rejectedQty) },
                rateViewColumn(),
                gstColumn(),
                amountColumn(),
              ]} />
          </View>
          <Totals compact style={viewStyles.totals} rows={[['Taxable value', t.taxable], ['GST', t.tax], ['Return value', t.total, true]]} />
        </Card>
        {prn.debitNotes.length ? (
          <Card style={viewStyles.history}>
            <PurchaseViewSection title="Debit notes" icon="link-variant" expanded={notesOpen} onToggle={() => setNotesOpen(open => !open)}>
              {prn.debitNotes.map(note => (
                <TouchableOpacity key={String(note.id)} disabled={!canOpen('PurchaseNotesScreen')} onPress={() => navigation.navigate('PurchaseNotesScreen', { type: 'debit', openDebitId: String(note.id), at: Date.now() })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                  <Text style={styles.cellStrong}>{note.number}</Text><Badge status={note.status} /><Text style={styles.cell}>{money(note.total)}</Text><Icon name="chevron-right" size={18} color={C.muted} />
                </TouchableOpacity>
              ))}
            </PurchaseViewSection>
          </Card>
        ) : null}
      </ScrollView>
      <View style={[styles.actions, viewStyles.actions]}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        <Btn label="Print / share" kind="secondary" icon="share-variant-outline" onPress={() => sharePdf(purchaseReturnHtml(prn, store), prn.number)} />
        {prn.status === 'draft' ? <Btn label="Edit" kind="secondary" icon="pencil-outline" onPress={() => onEdit(prn)} /> : null}
        {prn.status === 'draft' || (posted && isAdmin) ? <Btn label="Cancel return" kind="danger" icon="cancel" onPress={() => setCancelling(true)} /> : null}
        {prn.status === 'draft' ? <Btn label="Post" icon="keyboard-return" busy={busy} onPress={post} /> : null}
      </View>
      <ReasonModal visible={cancelling} title={`Cancel ${prn.number}`} message={posted ? 'The goods go back into stock and its unposted debit note is cancelled.' : undefined} onClose={() => setCancelling(false)} onConfirm={cancel} />
    </View>
  );
}

export default function PurchaseReturnScreen() {
  const route = useRoute();
  const params = route.params || {};
  const [view, setView] = useState({ mode: 'list' });
  const [listKey, setListKey] = useState(0);
  useEffect(() => {
    if (params.open === 'new') setView({ mode: 'edit', prn: null, grnId: params.grnId || null });
    else { setView({ mode: 'list' }); setListKey(key => key + 1); }
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const toList = useCallback(() => { setView({ mode: 'list' }); setListKey(key => key + 1); }, []);
  usePurchaseBack(useCallback(() => backFromView(view.mode, toList), [view.mode, toList]));
  return (
    <Screen title="Purchase Returns" subtitle={view.mode === 'list' ? 'Goods sent back to suppliers (PRN); a debit note claims the money back' : undefined}>
      {view.mode === 'list' ? <ReturnList key={listKey} onOpen={id => setView({ mode: 'view', id })} onNew={() => setView({ mode: 'edit', prn: null })} /> : null}
      {view.mode === 'edit' ? <ReturnEditor key={view.prn?.id || `new-${view.grnId || ''}`} prn={view.prn} initialGrnId={view.grnId} onCancel={() => (view.prn ? setView({ mode: 'view', id: view.prn.id }) : toList())} onDone={id => setView({ mode: 'view', id })} /> : null}
      {view.mode === 'view' ? <ReturnView key={String(view.id)} id={view.id} onBack={toList} onEdit={prn => setView({ mode: 'edit', prn })} /> : null}
    </Screen>
  );
}
