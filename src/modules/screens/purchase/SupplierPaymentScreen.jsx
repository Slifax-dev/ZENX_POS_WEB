import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from '../../native';
import {  useFocusEffect, useRoute  } from '../../browser'
import { money, PAYMENT_MODES, PURCHASE, round2, todayText, toNumber, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { MODE_LABEL, paymentVoucherHtml, sharePdf } from '../../purchase/documents';
import { backFromView, Badge, Btn, C, Card, CellInput, Choice, DateField, Field, Info, ReasonModal, Screen, Select, styles, Table, toastError, toastOk, Toolbar, Totals, usePurchaseBack, useSupplierOptions } from '../../purchase/ui';

const STATUSES = [{ value: '', label: 'All' }, { value: 'posted', label: 'Posted' }, { value: 'cheque_pending', label: 'Cheque pending' }, { value: 'cancelled', label: 'Cancelled' }];
const paymentBadge = row => (row.status === 'cancelled' ? (row.chequeStatus === 'bounced' ? 'bounced' : 'cancelled') : row.mode === 'cheque' && row.chequeStatus === 'pending' ? 'cheque_pending' : row.mode === 'cheque' ? 'cleared' : 'posted');

function PaymentList({ initialSupplierId, onOpen, onNew }) {
  const api = usePurchaseApi();
  const { options: supplierOptions } = useSupplierOptions();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [supplierId, setSupplierId] = useState(initialSupplierId || null);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.payments, { page, search: query, status, ...(supplierId ? { supplierId } : {}) });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
    } catch (error) { toastError('Payments', error, 'Could not load payments.'); }
    finally { setLoading(false); }
  }, [api, query, status, supplierId]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  return (
    <View style={{ flex: 1 }}>
      <Toolbar search={search} onSearch={text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); }} placeholder="Payment no, UTR or cheque no"
        statuses={STATUSES} status={status} onStatus={setStatus}
        extra={<Select value={supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={setSupplierId} style={{ width: 200, marginBottom: 0 }} />}
        onNew={() => onNew(supplierId)} newLabel="Make payment" />
      <View style={{ flex: 1, marginHorizontal: 18 }}>
        <Table virtualized rows={rows} loading={loading && !rows.length} onRowPress={row => onOpen(row.id)} empty="No payments yet."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'number', title: 'Payment No', render: row => <Text style={styles.cellStrong}>{row.number}</Text> },
            { key: 'date', title: 'Date' },
            { key: 'supplier', title: 'Supplier', flex: 2, render: row => <Text style={styles.cellStrong}>{row.supplierName}</Text> },
            { key: 'mode', title: 'Mode', flex: 1.3, render: row => <View><Text style={styles.cell}>{MODE_LABEL[row.mode] || row.mode}</Text>{row.referenceNo ? <Text style={styles.cellSub}>{row.referenceNo}</Text> : null}</View> },
            { key: 'amount', title: 'Paid', align: 'right', render: row => <View style={{ alignItems: 'flex-end' }}><Text style={styles.cellStrong}>{money(row.amount)}</Text>{row.tdsAmount ? <Text style={styles.cellSub}>+ TDS {money(row.tdsAmount)}</Text> : null}</View> },
            { key: 'unallocated', title: 'Advance', align: 'right', render: row => (row.status === 'posted' && row.unallocated > 0 ? <Text style={[styles.cell, { color: 'var(--module-warning)' }]}>{money(row.unallocated)}</Text> : '—') },
            { key: 'status', title: 'Status', flex: 1.3, render: row => <Badge status={paymentBadge(row)} /> },
          ]} />
      </View>
    </View>
  );
}

// Oldest due first until the money runs out.
const autoAllocate = (items, available) => {
  let left = round2(available);
  return Object.fromEntries(items.map(item => {
    const take = round2(Math.max(Math.min(item.outstanding, left), 0));
    left = round2(left - take);
    return [String(item.invoiceId ?? 'opening'), take ? String(take) : ''];
  }));
};

function PaymentEditor({ initialSupplierId, onDone, onCancel }) {
  const api = usePurchaseApi();
  const { options: supplierOptions } = useSupplierOptions();
  const [form, setForm] = useState({ supplierId: initialSupplierId || null, date: todayText(), mode: 'bank', bankAccount: '', referenceNo: '', chequeDate: todayText(), amount: '', tdsAmount: '', remarks: '' });
  const [open, setOpen] = useState(null);
  const [alloc, setAlloc] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  useEffect(() => {
    if (!form.supplierId) { setOpen(null); setAlloc({}); return; }
    api.get(PURCHASE.openItems(form.supplierId)).then(data => { setOpen(data); setAlloc({}); }).catch(error => toastError('Payment', error, 'Could not load the open bills.'));
  }, [api, form.supplierId]);
  const settles = round2(toNumber(form.amount) + toNumber(form.tdsAmount));
  const allocated = round2(Object.values(alloc).reduce((sum, value) => sum + toNumber(value), 0));
  const advance = round2(settles - allocated);
  const items = open?.items || [];
  const due = round2(items.reduce((sum, item) => sum + item.outstanding, 0));
  const save = async () => {
    if (!form.supplierId) { toastError('Payment', null, 'Select the supplier.'); return; }
    if (toNumber(form.amount) < 0 || toNumber(form.tdsAmount) < 0) { toastError('Payment', null, 'Amounts cannot be negative.'); return; }
    if (settles <= 0) { toastError('Payment', null, 'Enter the amount paid.'); return; }
    // Same rules as the server, checked before asking to confirm.
    if (['bank', 'cheque'].includes(form.mode) && !form.bankAccount.trim()) { toastError('Payment', null, 'Enter the bank account the money was paid from.'); return; }
    if (['bank', 'upi'].includes(form.mode) && !form.referenceNo.trim()) { toastError('Payment', null, 'Enter the UTR / transaction reference.'); return; }
    if (form.mode === 'cheque' && !form.referenceNo.trim()) { toastError('Payment', null, 'Enter the cheque number.'); return; }
    if (form.mode === 'cheque' && !form.chequeDate) { toastError('Payment', null, 'Enter the cheque date.'); return; }
    if (allocated > settles + 0.001) { toastError('Payment', null, `Allocated ${money(allocated)} is more than ${money(settles)} paid.`); return; }
    const over = items.find(item => toNumber(alloc[String(item.invoiceId ?? 'opening')]) > item.outstanding + 0.001);
    if (over) { toastError('Payment', null, `${over.number}: only ${money(over.outstanding)} is due.`); return; }
    const run = async () => {
      setBusy(true);
      try {
        const response = await api.post(PURCHASE.payments, {
          ...form, amount: toNumber(form.amount), tdsAmount: toNumber(form.tdsAmount), chequeDate: form.mode === 'cheque' ? form.chequeDate : null,
          allocations: items.flatMap(item => { const amount = toNumber(alloc[String(item.invoiceId ?? 'opening')]); return amount > 0 ? [{ invoiceId: item.invoiceId ? String(item.invoiceId) : null, amount }] : []; }),
        });
        toastOk('Payment', `${response.data.number} saved${response.data.advance > 0 ? ` — ${money(response.data.advance)} kept as advance` : ''}.`);
        onDone(response.data.id);
      } catch (error) { toastError('Payment', error, 'Could not save the payment.'); }
      finally { setBusy(false); }
    };
    Alert.alert('Save payment', `Record ${money(toNumber(form.amount))} paid to ${open?.supplier?.name}${toNumber(form.tdsAmount) ? ` with TDS ${money(toNumber(form.tdsAmount))}` : ''}?${advance > 0 ? `\n${money(advance)} will be kept as an advance.` : ''}`, [{ text: 'Go back', style: 'cancel' }, { text: 'Save', onPress: run }]);
  };
  const needsBank = ['bank', 'cheque'].includes(form.mode), needsRef = ['bank', 'upi', 'cheque'].includes(form.mode);
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Card title="Make a supplier payment">
        <View style={styles.grid}>
          <Select label="Supplier" required value={form.supplierId} options={supplierOptions} searchFirst onChange={value => set('supplierId', value)} style={[styles.col, { flexBasis: 320 }]} />
          <DateField label="Payment date" required value={form.date} onChange={value => set('date', value)} style={styles.col} />
          <Info label="Due to this supplier" value={open ? money(due) : null} style={styles.col} />
        </View>
        <Text style={styles.label}>Payment mode *</Text>
        <Choice options={PAYMENT_MODES} value={form.mode} onChange={value => set('mode', value)} />
        <View style={[styles.grid, { marginTop: 10 }]}>
          {needsBank ? <Field label="Paid from bank account *" value={form.bankAccount} onChangeText={value => set('bankAccount', value)} placeholder="e.g. HDFC current a/c 1234" maxLength={100} style={styles.col} /> : null}
          {needsRef ? <Field label={form.mode === 'cheque' ? 'Cheque number *' : 'UTR / transaction ref *'} value={form.referenceNo} onChangeText={value => set('referenceNo', value)} maxLength={50} style={styles.col} /> : <Field label="Reference" value={form.referenceNo} onChangeText={value => set('referenceNo', value)} maxLength={50} style={styles.col} />}
          {form.mode === 'cheque' ? <DateField label="Cheque date" required value={form.chequeDate} onChange={value => set('chequeDate', value)} allowFuture style={styles.col} /> : null}
        </View>
        <View style={styles.grid}>
          <Field label="Amount paid (₹) *" value={form.amount} onChangeText={value => set('amount', value)} keyboardType="decimal-pad" style={styles.col} />
          <Field label="TDS deducted (₹)" value={form.tdsAmount} onChangeText={value => set('tdsAmount', value)} keyboardType="decimal-pad" hint="Counts towards what is settled." style={styles.col} />
          <Field label="Remarks" value={form.remarks} onChangeText={value => set('remarks', value)} maxLength={2000} style={styles.col} />
        </View>
        {open?.advances?.length ? <Text style={styles.warn}>This supplier already has an advance of {money(open.advances.reduce((sum, row) => sum + row.unallocated, 0))} ({open.advances.map(row => row.number).join(', ')}). Use it from that payment's screen.</Text> : null}
      </Card>
      <Card title="Settle bills" right={<Btn small kind="secondary" label="Auto-allocate (oldest first)" icon="sort-clock-ascending-outline" disabled={!items.length || settles <= 0} onPress={() => setAlloc(autoAllocate(items, settles))} />}>
        {!form.supplierId ? <Text style={styles.hint}>Select the supplier to see bills that are still due.</Text> : null}
        <Table rows={items} keyOf={item => String(item.invoiceId ?? 'opening')} empty={open ? 'Nothing is due — the whole amount will be an advance.' : 'Loading…'}
          columns={[
            { key: 'number', title: 'Bill', flex: 1.6, render: item => <View><Text style={styles.cellStrong}>{item.number}</Text>{item.supplierInvoiceNo ? <Text style={styles.cellSub}>{item.supplierInvoiceNo} · {item.date}</Text> : null}</View> },
            { key: 'due', title: 'Due date', render: item => item.dueDate },
            { key: 'amount', title: 'Bill amount', align: 'right', render: item => money(item.amount) },
            { key: 'adjusted', title: 'Notes', align: 'right', render: item => (item.adjusted ? money(-item.adjusted) : '—') },
            { key: 'paid', title: 'Paid before', align: 'right', render: item => (item.paid ? money(item.paid) : '—') },
            { key: 'outstanding', title: 'Outstanding', align: 'right', render: item => <Text style={styles.cellStrong}>{money(item.outstanding)}</Text> },
            { key: 'alloc', title: 'Pay now', align: 'right', render: item => <CellInput width={110} value={alloc[String(item.invoiceId ?? 'opening')]} onChange={value => setAlloc(current => ({ ...current, [String(item.invoiceId ?? 'opening')]: value }))} /> },
          ]} />
        <Totals rows={[['Amount + TDS', settles], ['Allocated to bills', allocated], [advance >= 0 ? 'Advance (unallocated)' : 'Over-allocated', advance, true]]} />
      </Card>
      <View style={styles.actions}>
        <Btn label="Cancel" kind="secondary" onPress={onCancel} />
        <Btn label="Save payment" icon="cash-check" busy={busy} onPress={save} />
      </View>
    </ScrollView>
  );
}

function PaymentView({ id, onBack }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const store = useStore();
  const [payment, setPayment] = useState(null);
  const [open, setOpen] = useState(null);
  const [alloc, setAlloc] = useState({});
  const [busy, setBusy] = useState('');
  const [asking, setAsking] = useState(null);
  const load = useCallback(async () => {
    try {
      const data = await api.get(PURCHASE.payment(id));
      setPayment(data);
      if (data.status === 'posted' && data.unallocated > 0) { setOpen(await api.get(PURCHASE.openItems(data.supplier.id))); setAlloc({}); } else setOpen(null);
    } catch (error) { toastError('Payment', error, 'Could not load the payment.'); onBack(); }
  }, [api, id, onBack]);
  useEffect(() => { load(); }, [load]);
  if (!payment) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} size="large" />;
  const act = async (url, body, label) => {
    setBusy(label);
    try { await api.post(url, body); toastOk('Payment', `${payment.number}: ${label}.`); setAsking(null); await load(); }
    catch (error) { toastError('Payment', error, 'Could not update the payment.'); }
    finally { setBusy(''); }
  };
  const items = open?.items || [];
  const allocations = items.flatMap(item => { const amount = toNumber(alloc[String(item.invoiceId ?? 'opening')]); return amount > 0 ? [{ invoiceId: item.invoiceId ? String(item.invoiceId) : null, amount }] : []; });
  const posted = payment.status === 'posted';
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 0, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Card title={`${payment.number} · ${payment.supplier?.name || ''}`} right={<Badge status={paymentBadge(payment)} />}>
        <View style={styles.grid}>
          <Info label="Date" value={payment.date} style={styles.col} /><Info label="Mode" value={MODE_LABEL[payment.mode]} style={styles.col} />
          <Info label={payment.mode === 'cheque' ? 'Cheque no / date' : 'Reference'} value={[payment.referenceNo, payment.chequeDate].filter(Boolean).join(' · ')} style={styles.col} />
        </View>
        <View style={styles.grid}>
          <Info label="Bank account" value={payment.bankAccount} style={styles.col} /><Info label="Entered by" value={payment.createdBy} style={styles.col} />
          <Info label={payment.status === 'cancelled' ? 'Reason' : 'Remarks'} value={payment.status === 'cancelled' ? payment.statusReason : payment.remarks} style={styles.col} />
        </View>
        <Totals rows={[['Amount paid', payment.amount], payment.tdsAmount ? ['TDS deducted', payment.tdsAmount] : null, ['Settles', payment.settles], ['Allocated to bills', payment.allocated], [posted ? 'Advance (unallocated)' : 'Advance', payment.unallocated, true]]} />
      </Card>
      <Card title="Settled against">
        <Table rows={payment.allocations} empty="Nothing allocated — the whole amount is an advance."
          columns={[
            { key: 'number', title: 'Bill', flex: 1.5, render: row => <View><Text style={[styles.cellStrong, row.reversed && { textDecorationLine: 'line-through', color: C.muted }]}>{row.number}</Text>{row.supplierInvoiceNo ? <Text style={styles.cellSub}>{row.supplierInvoiceNo} · {row.supplierInvoiceDate}</Text> : null}</View> },
            { key: 'on', title: 'Allocated on', render: row => row.allocatedOn },
            { key: 'amount', title: 'Amount', align: 'right', render: row => <Text style={[styles.cellStrong, row.reversed && { textDecorationLine: 'line-through', color: C.muted }]}>{money(row.amount)}</Text> },
            { key: 'state', title: '', render: row => (row.reversed ? <Badge status="cancelled" label="Reversed" /> : <View />) },
          ]} />
      </Card>
      {posted && payment.unallocated > 0 ? (
        <Card title={`Use the advance of ${money(payment.unallocated)}`} right={<Btn small kind="secondary" label="Auto-allocate" icon="sort-clock-ascending-outline" disabled={!items.length} onPress={() => setAlloc(autoAllocate(items, payment.unallocated))} />}>
          <Table rows={items} keyOf={item => String(item.invoiceId ?? 'opening')} empty="No bill of this supplier is due right now."
            columns={[
              { key: 'number', title: 'Bill', flex: 1.6, render: item => <View><Text style={styles.cellStrong}>{item.number}</Text>{item.supplierInvoiceNo ? <Text style={styles.cellSub}>{item.supplierInvoiceNo}</Text> : null}</View> },
              { key: 'due', title: 'Due date', render: item => item.dueDate },
              { key: 'outstanding', title: 'Outstanding', align: 'right', render: item => money(item.outstanding) },
              { key: 'alloc', title: 'Use now', align: 'right', render: item => <CellInput width={110} value={alloc[String(item.invoiceId ?? 'opening')]} onChange={value => setAlloc(current => ({ ...current, [String(item.invoiceId ?? 'opening')]: value }))} /> },
            ]} />
          <View style={styles.actions}><Btn label="Allocate" icon="check" disabled={!allocations.length} busy={busy === 'allocated'} onPress={() => act(PURCHASE.paymentAction(id, 'allocate'), { allocations }, 'allocated')} /></View>
        </Card>
      ) : null}
      <View style={styles.actions}>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        {isAdmin && posted ? <Btn label="Cancel payment" kind="danger" icon="cancel" onPress={() => setAsking('cancel')} /> : null}
        {isAdmin && posted && payment.mode === 'cheque' && payment.chequeStatus === 'pending' ? <Btn label="Cheque bounced" kind="danger" icon="alert-circle-outline" onPress={() => setAsking('bounced')} /> : null}
        {posted && payment.mode === 'cheque' && payment.chequeStatus === 'pending' ? <Btn label="Cheque cleared" kind="secondary" icon="check-circle-outline" busy={busy === 'cheque cleared'} onPress={() => act(PURCHASE.paymentAction(id, 'cheque'), { status: 'cleared' }, 'cheque cleared')} /> : null}
        <Btn label="Print / share voucher" icon="printer-outline" onPress={() => sharePdf(paymentVoucherHtml(payment, store), `${payment.number}_voucher`)} />
      </View>
      <ReasonModal visible={!!asking} title={asking === 'bounced' ? 'Cheque bounced' : `Cancel ${payment.number}`} message="Its allocations are undone and the amount is added back to what you owe the supplier."
        onClose={() => setAsking(null)} onConfirm={reason => (asking === 'bounced' ? act(PURCHASE.paymentAction(id, 'cheque'), { status: 'bounced', reason }, 'cheque bounced') : act(PURCHASE.paymentAction(id, 'cancel'), { reason }, 'cancelled'))} />
    </ScrollView>
  );
}

export default function SupplierPaymentScreen() {
  const route = useRoute();
  const params = route.params || {};
  const [view, setView] = useState({ mode: 'list' });
  const [listKey, setListKey] = useState(0);
  useEffect(() => {
    if (params.open === 'new') setView({ mode: 'edit', supplierId: params.supplierId || null });
    else if (params.openId) setView({ mode: 'view', id: params.openId });
    else { setView({ mode: 'list' }); setListKey(key => key + 1); }
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const toList = useCallback(() => { setView({ mode: 'list' }); setListKey(key => key + 1); }, []);
  usePurchaseBack(useCallback(() => backFromView(view.mode, toList), [view.mode, toList]));
  return (
    <Screen title="Supplier Payments" subtitle={view.mode === 'list' ? 'Pay suppliers and settle their bills; anything not allocated is kept as an advance' : undefined}>
      {view.mode === 'list' ? <PaymentList key={listKey} initialSupplierId={params.supplierId} onOpen={id => setView({ mode: 'view', id })} onNew={supplierId => setView({ mode: 'edit', supplierId })} /> : null}
      {view.mode === 'edit' ? <PaymentEditor key={`new-${view.supplierId || ''}`} initialSupplierId={view.supplierId} onCancel={toList} onDone={id => setView({ mode: 'view', id })} /> : null}
      {view.mode === 'view' ? <PaymentView key={String(view.id)} id={view.id} onBack={toList} /> : null}
    </Screen>
  );
}

