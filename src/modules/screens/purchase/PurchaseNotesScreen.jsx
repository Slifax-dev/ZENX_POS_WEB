import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from '../../native';
import {  useFocusEffect, useRoute  } from '../../browser'
import { CREDIT_REASONS, money, PURCHASE, qty, reasonLabel, round2, todayText, toNumber, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { debitNoteHtml, sharePdf } from '../../purchase/documents';
import { backFromView, Badge, Btn, C, Card, Choice, DateField, Field, Info, ReasonModal, Screen, Select, styles, Table, toastError, toastOk, Toolbar, Totals, useSupplierOptions, usePurchaseBack } from '../../purchase/ui';

const DEBIT_STATUSES = [{ value: '', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'posted', label: 'Posted' }, { value: 'sent', label: 'Sent' }, { value: 'acknowledged', label: 'Acknowledged' }, { value: 'settled', label: 'Settled' }, { value: 'cancelled', label: 'Cancelled' }];
const CREDIT_STATUSES = [{ value: '', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'posted', label: 'Posted' }, { value: 'cancelled', label: 'Cancelled' }];
const GST_RATES = [0, 5, 12, 18, 28].map(rate => ({ value: rate, label: `${rate}%` }));

function NoteList({ type, onOpen, onNew }) {
  const api = usePurchaseApi();
  const { options: supplierOptions } = useSupplierOptions();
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
      const data = await api.get(PURCHASE.notes, { type, page, search: query, status, ...(supplierId ? { supplierId } : {}) });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
    } catch (error) { toastError('Notes', error, 'Could not load notes.'); }
    finally { setLoading(false); }
  }, [api, type, query, status, supplierId]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  const debit = type === 'debit';
  return (
    <View style={{ flex: 1 }}>
      <Toolbar search={search} onSearch={text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); }} placeholder={debit ? 'DN number' : 'Note number'}
        statuses={debit ? DEBIT_STATUSES : CREDIT_STATUSES} status={status} onStatus={setStatus}
        extra={<Select value={supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={setSupplierId} style={{ width: 200, marginBottom: 0 }} />}
        onNew={debit ? null : onNew} newLabel="Enter credit note" />
      {debit ? <Text style={[styles.hint, { marginHorizontal: 18, marginBottom: 8 }]}>Debit notes are raised from purchase returns. Posting one reduces what you owe the supplier.</Text> : null}
      <View style={{ flex: 1, marginHorizontal: 18 }}>
        <Table virtualized rows={rows} loading={loading && !rows.length} onRowPress={row => onOpen(row.id)} empty={debit ? 'No debit notes. Post a purchase return with "debit note" to raise one.' : 'No supplier credit notes.'}
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'number', title: 'Number', render: row => <View><Text style={styles.cellStrong}>{row.number}</Text>{row.supplierNoteNo ? <Text style={styles.cellSub}>Supplier no {row.supplierNoteNo}</Text> : null}</View> },
            { key: 'date', title: 'Date' },
            { key: 'supplier', title: 'Supplier', flex: 2, render: row => <Text style={styles.cellStrong}>{row.supplierName}</Text> },
            { key: 'reason', title: debit ? 'For' : 'Reason', flex: 2, render: row => (debit ? row.reason : reasonLabel(CREDIT_REASONS, row.reason)) },
            { key: 'total', title: 'Amount', align: 'right', render: row => <Text style={styles.cellStrong}>{money(row.total)}</Text> },
            { key: 'status', title: 'Status', flex: 1.4, align: 'center', render: row => (
              <View style={{ alignItems: 'center', gap: 3 }}>
                <View><Badge status={row.status} /></View>
                {!debit && row.status === 'posted' && !row.adjustsPayable ? <Text style={[styles.cellSub, { textAlign: 'center' }]}>Settled the debit note</Text> : null}
              </View>
            ) },
          ]} />
      </View>
    </View>
  );
}

function DebitNoteView({ id, onBack }) {
  const api = usePurchaseApi();
  const store = useStore();
  const isAdmin = useIsAdmin();
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const load = useCallback(async () => {
    try { setNote(await api.get(PURCHASE.debitNote(id))); }
    catch (error) { toastError('Debit note', error, 'Could not load the debit note.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  if (!note) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const act = async (action, reason) => {
    setBusy(action);
    try { const response = await api.post(PURCHASE.debitNoteAction(id, action), reason ? { reason } : {}); toastOk('Debit note', `${note.number}: ${response.data.status}.`); setCancelling(false); await load(); }
    catch (error) { toastError('Debit note', error, 'Could not update the debit note.'); }
    finally { setBusy(''); }
  };
  const confirmPost = () => Alert.alert('Post debit note', `Reduce what you owe ${note.supplier?.name} by ${money(note.totals.total)}?`, [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: () => act('post') }]);
  const t = note.totals, s = note.status;
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 12 }}>
      <Card title={`${note.number} · ${note.supplier?.name || ''}`} right={<Badge status={s} />}>
        <View style={styles.grid}>
          <Info label="Date" value={note.date} style={styles.col} /><Info label="Purchase return" value={note.prnNumber} style={styles.col} />
          <Info label="Against invoice" value={note.invoiceNumber ? `${note.invoiceNumber} (${note.supplierInvoiceNo})` : null} style={styles.col} />
        </View>
        <Info label="Reason" value={note.reason} />
        {note.supplierCreditNote ? <Text style={styles.note}>Settled by the supplier's credit note {note.supplierCreditNote.supplierNoteNo} ({note.supplierCreditNote.number}).</Text> : null}
        {note.statusReason ? <Text style={[styles.warn, { marginTop: 8 }]}>{note.statusReason}</Text> : null}
      </Card>
      <Card title="Returned products">
        <Table rows={note.lines} keyOf={line => String(line.variantId)} empty="No products."
          columns={[
            { key: 'product', title: 'Product', flex: 2.6, render: line => <Text style={styles.cellStrong}>{line.productName}</Text> },
            { key: 'qty', title: 'Qty', align: 'right', render: line => qty(line.qty) },
            { key: 'rate', title: 'Rate', align: 'right', render: line => money(line.rate) },
            { key: 'gst', title: 'GST', align: 'right', render: line => `${qty(line.taxPercent)}%` },
            { key: 'total', title: 'Value', align: 'right', render: line => money(line.total) },
          ]} />
        <Totals rows={[['Taxable value', t.taxable], ...(note.taxType === 'inter' ? [['IGST', t.igst]] : [['CGST', t.cgst], ['SGST', t.sgst]]), ['Debit note total', t.total, true]]} />
      </Card>
      <View style={styles.actions}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        {s !== 'draft' && s !== 'cancelled' ? <Btn label="Print / share" kind="secondary" icon="share-variant-outline" onPress={() => sharePdf(debitNoteHtml(note, store), note.number)} /> : null}
        {isAdmin && ['draft', 'posted'].includes(s) ? <Btn label="Cancel" kind="danger" icon="cancel" onPress={() => setCancelling(true)} /> : null}
        {s === 'posted' ? <Btn label="Mark sent to supplier" kind="secondary" icon="send-outline" busy={busy === 'sent'} onPress={() => act('sent')} /> : null}
        {['posted', 'sent'].includes(s) ? <Btn label="Mark acknowledged" kind="secondary" icon="check-all" busy={busy === 'acknowledged'} onPress={() => act('acknowledged')} /> : null}
        {['posted', 'sent', 'acknowledged'].includes(s) ? <Btn label="Mark settled" kind="secondary" icon="handshake-outline" busy={busy === 'settled'} onPress={() => act('settled')} /> : null}
        {isAdmin && s === 'draft' ? <Btn label="Post" icon="check-decagram-outline" busy={busy === 'post'} onPress={confirmPost} /> : null}
      </View>
      {s === 'draft' && !isAdmin ? <Text style={[styles.hint, { textAlign: 'right' }]}>An admin posts debit notes.</Text> : null}
      <ReasonModal visible={cancelling} title={`Cancel ${note.number}`} message={s === 'posted' ? 'The amount is added back to what you owe the supplier.' : 'The return will no longer wait for a debit note.'} onClose={() => setCancelling(false)} onConfirm={reason => act('cancel', reason)} />
    </ScrollView>
  );
}

function CreditNoteEditor({ note, onDone, onCancel }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { options: supplierOptions } = useSupplierOptions();
  const [form, setForm] = useState(() => ({
    supplierId: note?.supplier ? String(note.supplier.id) : null, creditNoteNo: note?.supplierNoteNo || '', date: note?.date || todayText(), reason: note?.reason || 'rate_difference',
    invoiceId: note?.invoiceId ? String(note.invoiceId) : null, grnId: note?.grnId ? String(note.grnId) : null, prnId: note?.prnId ? String(note.prnId) : null,
    taxable: note ? String(note.totals.taxable) : '', taxPercent: note ? note.taxPercent : 18, remarks: note?.remarks || '',
  }));
  const [refs, setRefs] = useState({ invoices: [], grns: [], returns: [] });
  const [busy, setBusy] = useState('');
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  useEffect(() => {
    if (!form.supplierId) { setRefs({ invoices: [], grns: [], returns: [] }); return; }
    api.get(PURCHASE.supplierReferences(form.supplierId)).then(data => setRefs(data || { invoices: [], grns: [], returns: [] })).catch(error => toastError('Credit note', error, 'Could not load the supplier documents.'));
  }, [api, form.supplierId]);
  const tax = round2(toNumber(form.taxable) * toNumber(form.taxPercent) / 100);
  const save = async post => {
    if (!form.supplierId) { toastError('Credit note', null, 'Select the supplier.'); return; }
    if (!form.creditNoteNo.trim()) { toastError('Credit note', null, "Enter the supplier's credit note number."); return; }
    if (toNumber(form.taxable) <= 0) { toastError('Credit note', null, 'Enter the taxable value.'); return; }
    setBusy(post ? 'post' : 'save');
    try {
      const response = await api.post(note ? PURCHASE.creditNote(note.id) : PURCHASE.creditNotes, { ...form, creditNoteNo: form.creditNoteNo.trim(), taxable: toNumber(form.taxable), taxPercent: toNumber(form.taxPercent), post });
      toastOk('Credit note', !post ? `${response.data.number} saved as draft.` : response.data.settledDebitNote ? `${response.data.number} posted. Debit note ${response.data.settledDebitNote} is now settled.` : `${response.data.number} posted. What you owe is reduced.`);
      onDone(response.data.id);
    } catch (error) { toastError('Credit note', error, 'Could not save the credit note.'); }
    finally { setBusy(''); }
  };
  const prn = refs.returns.find(item => String(item.id) === String(form.prnId));
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Card title={note ? `Edit ${note.number}` : 'Enter a supplier credit note'}>
        <Text style={[styles.note, { marginBottom: 10 }]}>Record the credit note the supplier sent you (shortage, rate difference, discount or returned goods). It reduces what you owe, except for a return whose debit note is already posted: then it settles that debit note, which already reduced it.</Text>
        <View style={styles.grid}>
          <Select label="Supplier" required value={form.supplierId} options={supplierOptions} searchFirst onChange={value => setForm(current => ({ ...current, supplierId: value, invoiceId: null, grnId: null, prnId: null }))} disabled={!!note} style={[styles.col, { flexBasis: 300 }]} />
          <Field label="Supplier credit note no" required value={form.creditNoteNo} onChangeText={value => set('creditNoteNo', value)} maxLength={50} style={styles.col} />
          <DateField label="Credit note date" required value={form.date} onChange={value => set('date', value)} style={styles.col} />
        </View>
        <Text style={styles.label}>Reason *</Text>
        <Choice options={CREDIT_REASONS} value={form.reason} onChange={value => set('reason', value)} />
        <View style={[styles.grid, { marginTop: 10 }]}>
          <Select label="Against invoice" value={form.invoiceId} allowClear placeholder="Optional" options={refs.invoices.map(item => ({ value: String(item.id), label: `${item.number} · ${item.supplierInvoiceNo}`, sub: money(item.amount) }))} onChange={value => set('invoiceId', value)} style={styles.col} />
          <Select label="Against GRN" value={form.grnId} allowClear placeholder="Optional" options={refs.grns.map(item => ({ value: String(item.id), label: item.number, sub: item.creditNoteExpected ? 'Credit note expected' : '' }))} onChange={value => set('grnId', value)} style={styles.col} />
          <Select label="For purchase return" value={form.prnId} allowClear placeholder="Optional" options={refs.returns.map(item => ({ value: String(item.id), label: item.number, sub: `${item.status.replace(/_/g, ' ')} · ${money(item.amount)}${item.debitNote ? ` · ${item.debitNote.number} ${item.debitNote.status}` : ''}` }))} onChange={value => set('prnId', value)} style={styles.col} />
        </View>
        {prn ? <ReturnEffect prn={prn} supplierName={supplierOptions.find(item => item.value === form.supplierId)?.label} /> : null}
        <View style={[styles.grid, { marginTop: 10 }]}>
          <Field label="Taxable value (₹)" required value={form.taxable} onChangeText={value => set('taxable', value)} keyboardType="decimal-pad" style={styles.col} />
          <View style={styles.col}><Text style={styles.label}>GST rate</Text><Choice options={GST_RATES} value={Number(form.taxPercent)} onChange={value => set('taxPercent', value)} /></View>
        </View>
        <Field label="Remarks" value={form.remarks} onChangeText={value => set('remarks', value)} multiline maxLength={2000} />
        <Totals rows={[['Taxable value', toNumber(form.taxable)], ['GST', tax], ['Credit note total', round2(toNumber(form.taxable) + tax), true]]} />
      </Card>
      <View style={styles.actions}>
        <Btn label="Cancel" kind="secondary" onPress={onCancel} />
        <Btn label="Save draft" kind="secondary" icon="content-save-outline" busy={busy === 'save'} disabled={!!busy} onPress={() => save(false)} />
        {isAdmin ? <Btn label="Save & post" icon="check-decagram-outline" busy={busy === 'post'} disabled={!!busy} onPress={() => save(true)} /> : null}
      </View>
    </ScrollView>
  );
}

// What posting a credit note for this purchase return will do, in the owner's words.
function ReturnEffect({ prn, supplierName }) {
  const dn = prn.debitNote;
  const who = supplierName ? supplierName.split(' · ')[0] : 'the supplier';
  if (!dn) return <Text style={styles.note}>{prn.number} has no debit note, so this credit note reduces what you owe {who}.</Text>;
  if (dn.status === 'draft') return <Text style={styles.note}>{dn.number} for {prn.number} is still a draft. Posting this credit note cancels that draft and reduces what you owe {who}.</Text>;
  if (dn.status === 'settled' && dn.settledByCreditNote) return <Text style={styles.warn}>{dn.number} for {prn.number} is already settled by another credit note. Choose another return, or leave this blank.</Text>;
  return (
    <View style={{ padding: 10, borderRadius: 8, backgroundColor: 'var(--module-field)', gap: 2 }}>
      <Text style={[styles.cellStrong, { color: 'var(--module-link)' }]}>Posting this settles debit note {dn.number}</Text>
      <Text style={styles.cell}>{dn.number} ({money(dn.total)}) already reduced what you owe {who} when it was posted. This credit note marks it Settled; Supplier Outstanding does not change again.</Text>
    </View>
  );
}

function CreditNoteView({ id, onEdit, onBack }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const load = useCallback(async () => {
    try { setNote(await api.get(PURCHASE.creditNote(id))); }
    catch (error) { toastError('Credit note', error, 'Could not load the credit note.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  if (!note) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const post = async () => {
    setBusy(true);
    try {
      const response = await api.post(PURCHASE.creditNoteAction(id, 'post'));
      toastOk('Credit note', response?.data?.settledDebitNote ? `${note.number} posted. Debit note ${response.data.settledDebitNote} is now settled.` : `${note.number} posted. What you owe is reduced.`);
      await load();
    } catch (error) { toastError('Credit note', error, 'Could not post.'); }
    finally { setBusy(false); }
  };
  const cancel = async reason => {
    try { await api.post(PURCHASE.creditNoteAction(id, 'cancel'), { reason }); toastOk('Credit note', `${note.number} cancelled.`); setCancelling(false); await load(); }
    catch (error) { toastError('Credit note', error, 'Could not cancel.'); }
  };
  const t = note.totals;
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 12 }}>
      <Card title={`${note.number} · ${note.supplier?.name || ''}`} right={<Badge status={note.status} />}>
        <View style={styles.grid}>
          <Info label="Supplier credit note" value={`${note.supplierNoteNo} · ${note.date}`} style={styles.col} /><Info label="Reason" value={reasonLabel(CREDIT_REASONS, note.reason)} style={styles.col} />
          <Info label="Linked to" value={[note.invoiceNumber && `${note.invoiceNumber} (${note.supplierInvoiceNo})`, note.grnNumber, note.prnNumber].filter(Boolean).join(' · ') || 'Supplier account'} style={styles.col} />
        </View>
        <Info label={note.status === 'cancelled' ? 'Cancel reason' : 'Remarks'} value={note.status === 'cancelled' ? note.statusReason : note.remarks} />
        {note.status === 'posted' ? <Text style={styles.note}>{note.adjustsPayable ? 'This note reduced what you owe the supplier.' : 'This note settled the debit note of its purchase return. That debit note had already reduced what you owe, so this note did not reduce it again.'}</Text> : null}
        <Totals rows={[['Taxable value', t.taxable], ...(note.taxType === 'inter' ? [['IGST', t.igst]] : [['CGST', t.cgst], ['SGST', t.sgst]]), ['Total', t.total, true]]} />
      </Card>
      <View style={styles.actions}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        {note.status === 'draft' ? <Btn label="Edit" kind="secondary" icon="pencil-outline" onPress={() => onEdit(note)} /> : null}
        {note.status === 'draft' || (note.status === 'posted' && isAdmin) ? <Btn label="Cancel" kind="danger" icon="cancel" onPress={() => setCancelling(true)} /> : null}
        {note.status === 'draft' && isAdmin ? <Btn label="Post" icon="check-decagram-outline" busy={busy} onPress={post} /> : null}
      </View>
      <ReasonModal visible={cancelling} title={`Cancel ${note.number}`} onClose={() => setCancelling(false)} onConfirm={cancel} />
    </ScrollView>
  );
}

export default function PurchaseNotesScreen() {
  const route = useRoute();
  const params = route.params || {};
  const [type, setType] = useState(params.type === 'credit' ? 'credit' : 'debit');
  const [view, setView] = useState({ mode: 'list' });
  const [listKey, setListKey] = useState(0);
  useEffect(() => {
    if (params.type) setType(params.type === 'credit' ? 'credit' : 'debit');
    if (params.openDebitId) setView({ mode: 'debit', id: params.openDebitId });
    else if (params.openCreditId) setView({ mode: 'credit', id: params.openCreditId });
    else { setView({ mode: 'list' }); setListKey(key => key + 1); }
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const toList = useCallback(() => { setView({ mode: 'list' }); setListKey(key => key + 1); }, []);
  usePurchaseBack(useCallback(() => backFromView(view.mode, toList), [view.mode, toList]));
  return (
    <Screen title="Credit Note / Debit Note" subtitle={view.mode === 'list' ? 'Debit notes you raise on returns, and credit notes your suppliers send' : undefined}
      right={view.mode === 'list' ? <Choice options={[{ value: 'debit', label: 'Debit notes' }, { value: 'credit', label: 'Supplier credit notes' }]} value={type} onChange={value => { setType(value); setListKey(key => key + 1); }} /> : null}>
      {view.mode === 'list' ? <NoteList key={`${type}-${listKey}`} type={type} onOpen={id => setView({ mode: type, id })} onNew={() => setView({ mode: 'creditEdit', note: null })} /> : null}
      {view.mode === 'debit' ? <DebitNoteView key={String(view.id)} id={view.id} onBack={toList} /> : null}
      {view.mode === 'credit' ? <CreditNoteView key={String(view.id)} id={view.id} onBack={toList} onEdit={note => setView({ mode: 'creditEdit', note })} /> : null}
      {view.mode === 'creditEdit' ? <CreditNoteEditor key={view.note?.id || 'new'} note={view.note} onCancel={() => (view.note ? setView({ mode: 'credit', id: view.note.id }) : toList())} onDone={id => setView({ mode: 'credit', id })} /> : null}
    </Screen>
  );
}
