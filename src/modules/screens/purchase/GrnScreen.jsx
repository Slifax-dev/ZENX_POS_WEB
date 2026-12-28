import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, useWindowDimensions, View } from '../../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../../browser'
import {  useSafeAreaInsets  } from '../../browser'
import ApiServices from '../../../api/apiServices'
import { CashfreeCheckoutModal, Icon } from '../../browser'
import { usePurchaseAccess } from '../../services/PurchaseAccess'
import { costPriceOf, editLine, lineExtras, lineValue, money, PURCHASE, qty, STATUS, sumValues, todayText, toNumber, useIsAdmin, usePurchaseApi, useStore } from '../../purchase/api';
import { discViewColumn, inputColumn, productColumn, qtyViewColumn, rateColumn, removeColumn } from '../../purchase/lineColumns';
import { grnHtml, sharePdf } from '../../purchase/documents';
import { backFromView, Badge, Btn, C, Card, CellInput, Choice, DateField, Detail, Empty, Field, FormHeader, Info, LinesSummary, purchaseListStyles as listStyles, PurchaseProductEntry, PurchaseViewSection, purchaseViewStyles as viewStyles, ReasonModal, Screen, Select, styles, supplierGstinColumn, Table, toastError, toastOk, Toolbar, Totals, useSupplierOptions, usePurchaseBack, useCanOpen, usePurchaseEntryFocus } from '../../purchase/ui';

const STATUSES = [{ value: '', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'pending', label: 'Pending invoice' }, { value: 'posted', label: 'Posted' }, { value: 'cancelled', label: 'Cancelled' }];
const listStatus = value => value ? <View><Badge status={value} label={STATUS[value]?.label || String(value).replace(/_/g, ' ')} /></View> : '—';

// RiskEdge Invoice Vision: the owner photographs or uploads supplier bills there, and each exported
// bill comes back here to review and save as a GRN. Shown only when super admin has switched it on.
function useInvoiceVisionBills() {
  const api = usePurchaseApi();
  const [state, setState] = useState({ enabled: false, rows: [], loading: true, error: null });
  const load = useCallback(async () => {
    setState(current => ({ ...current, loading: true, error: null }));
    try {
      const data = await api.get(PURCHASE.imports);
      setState({ enabled: !!data?.enabled, requested: !!data?.requested, rows: data?.rows || [], credits: data?.credits || null, loading: false, error: null });
    } catch (error) { setState(current => ({ ...current, loading: false, error })); }
  }, [api]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { ...state, reload: load };
}

function useOpenInvoiceVision() {
  const api = usePurchaseApi();
  const [opening, setOpening] = useState(false);
  const open = async () => {
    if (opening) return;
    setOpening(true);
    const tab = window.open('', '_blank');
    try {
      // A one-time sign-in link: it works once, for 60 seconds, so it is opened at once and not kept.
      const response = await api.post(PURCHASE.invoiceVisionLaunch);
      if (tab) { tab.opener = null; tab.location.replace(response.data.url); }
      else window.location.assign(response.data.url);
    } catch (error) { tab?.close(); toastError('Invoice Vision', error, 'Could not open Invoice Vision.'); }
    finally { setOpening(false); }
  };
  return { open, opening };
}

// Invoice Vision credits (set by ZenxPOS super admin): free bills each month, then each bill is
// paid from the store's Invoice Vision wallet. Only a store admin tops it up.
const creditLine = credits => credits ? [
  credits.quota ? `${credits.freeRemaining} of ${credits.quota} free bills left in ${credits.month}` : 'No free bills',
  `wallet ${money(credits.wallet)}`,
  `${money(credits.price)} per extra bill`,
].join(' · ') : '';
const WALLET_TYPES = { topup: 'Top-up', bill: 'Bill read', adjustment: 'Adjustment by ZenxPOS' };
const TOPUP_AMOUNTS = [200, 500, 1000, 2000];

function InvoiceVisionWallet({ visible, onClose, onChanged }) {
  const api = usePurchaseApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('500');
  const [starting, setStarting] = useState(false);
  const [checkout, setCheckout] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await api.get(PURCHASE.invoiceVisionWallet)); }
    catch (error) { toastError('Invoice Vision wallet', error, 'Could not load the wallet.'); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { if (visible) load(); }, [visible, load]);
  const credits = data?.credits;
  const startTopup = async () => {
    const value = Number(amount), min = credits?.topup?.min ?? 100, max = credits?.topup?.max ?? 50000;
    if (!Number.isInteger(value) || value < min || value > max) { toastError('Top up', null, `Enter a whole amount between ₹${min} and ₹${max}.`); return; }
    setStarting(true);
    try { setCheckout((await api.post(PURCHASE.invoiceVisionTopup, { amount: value }))?.data); }
    catch (error) { toastError('Top up', error, 'Could not start the payment.'); }
    finally { setStarting(false); }
  };
  const verify = useCallback(async orderId => (await api.post(PURCHASE.invoiceVisionVerify, { orderId }))?.data, [api]);
  const onPaid = async result => {
    setCheckout(null);
    toastOk('Invoice Vision wallet', `Topped up. Balance ${money(result?.wallet)}${result?.billsPaid ? `; ${result.billsPaid} waiting ${result.billsPaid === 1 ? 'bill' : 'bills'} paid` : ''}.`);
    await load();
    onChanged?.();
  };
  return (
    <>
    <Modal visible={visible && !checkout} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, walletStyles.sheet]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Invoice Vision wallet</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}><Icon name="close" size={22} color={C.muted} /></TouchableOpacity>
          </View>
          {loading && !data ? <ActivityIndicator color={C.primary} style={walletStyles.loading} /> : null}
          {credits ? (
            <ScrollView style={walletStyles.body} contentContainerStyle={walletStyles.bodyContent}>
              <View style={walletStyles.metrics}>
                <View style={walletStyles.metric}><Text style={styles.cell}>{`Free bills · ${credits.month}`}</Text><Text style={walletStyles.value}>{`${credits.freeRemaining} of ${credits.quota} left`}</Text></View>
                <View style={walletStyles.metric}><Text style={styles.cell}>Wallet</Text><Text style={walletStyles.value}>{money(credits.wallet)}</Text></View>
                <View style={walletStyles.metric}><Text style={styles.cell}>Each extra bill</Text><Text style={walletStyles.value}>{money(credits.price)}</Text></View>
              </View>
              <Text style={styles.cell}>Each supplier bill Invoice Vision sends here uses one free bill, then {money(credits.price)} from this wallet. Free bills renew on the 1st of every month.</Text>
              {credits.due ? <Text style={[styles.cell, { color: C.danger }]}>{`${credits.due} ${credits.due === 1 ? 'bill is' : 'bills are'} waiting for payment (${money(credits.dueAmount)}). ${credits.due === 1 ? 'It opens' : 'They open'} as soon as the wallet covers ${credits.due === 1 ? 'it' : 'them'}.`}</Text> : null}
              {credits.canTopUp && credits.onlinePayment ? (
                <View style={walletStyles.topup}>
                  <Text style={styles.cellStrong}>Top up</Text>
                  <Choice options={TOPUP_AMOUNTS.map(value => ({ value: String(value), label: `₹${value}` }))} value={amount} onChange={setAmount} />
                  <View style={walletStyles.topupRow}>
                    <Field label="Amount (₹)" value={amount} onChangeText={text => setAmount(text.replace(/\D/g, ''))} keyboardType="number-pad" style={walletStyles.amount} />
                    <Btn label="Pay online" icon="credit-card-outline" busy={starting} onPress={startTopup} />
                  </View>
                </View>
              ) : (
                <Text style={styles.cell}>{credits.canTopUp ? 'Online payment is not available right now. Contact ZenxPOS support to add money to this wallet.' : 'Only your store admin can top up this wallet.'}</Text>
              )}
              <Text style={styles.cellStrong}>Wallet history</Text>
              {(data?.transactions || []).length ? data.transactions.map(row => (
                <View key={row.id} style={walletStyles.row}>
                  <View style={walletStyles.rowText}>
                    <Text style={styles.cell}>{WALLET_TYPES[row.type] || row.type}{row.note && row.type !== 'topup' ? ` · ${row.note}` : ''}</Text>
                    <Text style={[styles.cell, { color: C.muted }]}>{new Date(row.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
                  </View>
                  <Text style={[styles.cellStrong, row.amount < 0 ? walletStyles.debit : walletStyles.credit]}>{row.amount < 0 ? money(row.amount) : `+${money(row.amount)}`}</Text>
                </View>
              )) : <Text style={styles.cell}>No wallet activity yet.</Text>}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
    <CashfreeCheckoutModal checkout={checkout} title="Top up Invoice Vision wallet" verify={verify} onPaid={onPaid} onClose={() => { setCheckout(null); load(); }} />
    </>
  );
}

function InvoiceVisionBar({ bills, onBills }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { can } = usePurchaseAccess();
  const { open, opening } = useOpenInvoiceVision();
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const count = bills.rows.length;
  const credits = bills.credits;
  // Switched on by super admin but RiskEdge is still being set up: free bills and the wallet show,
  // so the store can top up before its first bill.
  const settingUp = !bills.enabled && !!credits?.enabled;
  // Not switched on: the store's primary admin can ask ZenxPOS support to add it.
  if (!bills.enabled && !count && !settingUp) {
    if (!isAdmin || bills.loading || bills.error) return null;
    const ask = async () => {
      setAsking(true);
      try { await api.post(PURCHASE.invoiceVisionRequest, { notes: 'Requested from Purchase > GRN.' }); setAsked(true); toastOk('Invoice Vision', 'Request sent. ZenxPOS support will switch it on for your store.'); }
      catch (error) { toastError('Invoice Vision', error, 'Could not send the request.'); }
      finally { setAsking(false); }
    };
    const waiting = asked || bills.requested;
    return (
      <View style={visionStyles.bar}>
        <View style={visionStyles.barText}>
          <Text style={styles.cellStrong}>Invoice Vision (add-on)</Text>
          <Text style={styles.cell} numberOfLines={2}>{waiting ? 'Requested. ZenxPOS support will switch it on for your store.' : 'Read supplier bills from photos or PDFs and save them as GRNs without typing.'}</Text>
        </View>
        {waiting ? null : <Btn label="Ask to switch on" kind="secondary" icon="email-fast-outline" busy={asking} onPress={ask} />}
      </View>
    );
  }
  return (
    <View style={visionStyles.bar}>
      <View style={visionStyles.barText}>
        <Text style={styles.cellStrong}>Invoice Vision</Text>
        <Text style={styles.cell} numberOfLines={2}>{count ? `${count} supplier ${count === 1 ? 'bill' : 'bills'} read from photos or PDFs, ready to review.` : settingUp ? 'Switched on for your store. ZenxPOS support is finishing the set-up; Open Invoice Vision appears here when it is ready.' : 'Upload supplier bills as photos or PDFs; they come back here ready to save as GRNs.'}</Text>
        {credits?.enabled ? <Text style={[styles.cell, !credits.canOpen && { color: C.danger }]} numberOfLines={2}>{credits.canOpen ? creditLine(credits) : `No free bills or wallet money left (${creditLine(credits)}). Top up the wallet to read more bills.`}</Text> : null}
      </View>
      {count ? <Btn label={`Review bills (${count})`} kind="secondary" icon="file-document-multiple-outline" onPress={onBills} /> : null}
      {credits?.enabled ? <Btn label="Wallet" kind="secondary" icon="wallet-outline" onPress={() => setWalletOpen(true)} /> : null}
      {bills.enabled && can('GrnScreen', 'add') ? <Btn label="Open Invoice Vision" icon="text-recognition" busy={opening} onPress={open} /> : null}
      <InvoiceVisionWallet visible={walletOpen} onClose={() => setWalletOpen(false)} onChanged={bills.reload} />
    </View>
  );
}

const flagText = row => (row.flags || []).map(flag => flag.text).join(' ');
function BillList({ onOpen, onBack }) {
  const api = usePurchaseApi();
  const bills = useInvoiceVisionBills();
  const { open, opening } = useOpenInvoiceVision();
  const [openingId, setOpeningId] = useState(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const pick = async row => {
    if (openingId) return;
    setOpeningId(row.id);
    try { onOpen(await api.get(PURCHASE.import(row.id))); }
    catch (error) {
      toastError('Invoice Vision', error, 'Could not open the bill.');
      // Waiting for payment: show the wallet so a store admin can top up.
      if (error?.response?.status === 402) { setWalletOpen(true); bills.reload(); }
    }
    finally { setOpeningId(null); }
  };
  return (
    <View style={listStyles.screen}>
      <View style={visionStyles.bar}>
        <View style={visionStyles.barText}>
          <Text style={styles.cellStrong}>Bills from Invoice Vision</Text>
          <Text style={styles.cell}>Tap a bill to check the supplier and products, then save it as a GRN. Stock changes only when the GRN is posted.</Text>
        </View>
        <Btn label="Back" kind="secondary" icon="arrow-left" onPress={onBack} />
        {bills.credits ? <Btn label="Wallet" kind="secondary" icon="wallet-outline" onPress={() => setWalletOpen(true)} /> : null}
        {bills.enabled ? <Btn label="Open Invoice Vision" icon="text-recognition" busy={opening} onPress={open} /> : null}
      </View>
      {bills.credits ? <Text style={[styles.cell, visionStyles.credits, !bills.credits.canOpen && { color: C.danger }]}>{creditLine(bills.credits)}</Text> : null}
      <InvoiceVisionWallet visible={walletOpen} onClose={() => setWalletOpen(false)} onChanged={bills.reload} />
      {bills.error ? <Text style={[styles.cell, visionStyles.error]}>{bills.error?.response?.data?.errors || 'Could not load the bills.'}</Text> : null}
      <View style={listStyles.table}>
        <Table rows={bills.rows} numbered="Sl No" loading={bills.loading && !bills.rows.length} onRowPress={pick}
          empty={bills.error ? 'Could not load the bills.' : 'No bills to review. Bills you export from Invoice Vision appear here.'}
          columns={[
            { key: 'draft', title: 'Draft', width: 120, keep: true, render: row => openingId === row.id ? <ActivityIndicator color={C.primary} /> : <Text style={styles.cellStrong}>{row.draftNumber}</Text> },
            { key: 'supplier', title: 'Supplier', minWidth: 130, flex: 2, keep: true, render: row => (
              <View>
                <Text numberOfLines={2} style={styles.cell}>{row.supplierName}</Text>
                {!row.supplierId ? <Text style={[styles.cell, { color: C.danger }]}>Not in your suppliers</Text> : null}
              </View>
            ) },
            { key: 'bill', title: 'Supplier invoice', minWidth: 110, priority: 2, render: row => [row.supplierInvoiceNo, row.supplierInvoiceDate].filter(Boolean).join(' · ') },
            { key: 'lines', title: 'Lines', width: 56, align: 'right', priority: 4, render: row => qty(row.lineCount) },
            { key: 'amount', title: 'Bill total', width: 104, align: 'right', priority: 1, render: row => <Text style={styles.cellStrong}>{money(row.grandTotal)}</Text> },
            { key: 'check', title: 'To check', minWidth: 160, flex: 2, priority: 3, render: row => row.charge === 'due' ? <Text style={[styles.cell, { color: C.danger }]} numberOfLines={3}>{`Payment due ${money(row.chargeAmount)}. Top up the wallet to open it.`}</Text> : row.flags?.length ? <Text style={[styles.cell, { color: C.danger }]} numberOfLines={3}>{flagText(row)}</Text> : <Text style={styles.cell}>Ready</Text> },
          ]} />
      </View>
    </View>
  );
}

function GrnList({ initial, onOpen, onNew, onBills }) {
  const bills = useInvoiceVisionBills();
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
      <InvoiceVisionBar bills={bills} onBills={onBills} />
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

// A line read from an Invoice Vision bill. Its figures are the bill's; the product details are ours.
const fromBillLine = (line, index) => withExtras({
  key: `bill-${index}`, poLineId: null, variantId: line.variantId, productName: line.product.productName, productCode: line.product.productCode, packSize: line.product.packSize,
  hsn: line.product.hsn, eanCode: line.product.eanCode, variantCode: line.product.variantCode, baseUnit: line.product.baseUnit,
  poQty: null, previouslyReceived: null, pending: null, poRate: null, taxPercent: line.product.taxPercent,
  receivedQty: String(line.receivedQty), rejectedQty: '0', rejectionReason: '', freeQty: String(line.freeQty || 0), rate: String(line.rate ?? 0), mrp: String(line.mrp ?? line.product.mrp ?? 0),
  salePrice: line.product.salePrice == null ? '' : String(line.product.salePrice), discountPercent: String(line.discountPercent || 0),
  batchNo: line.batchNo || '', expiryDate: line.expiryDate || '', purchaseUnit: null, caseQty: 1,
});
// The bill's figures for a product the owner picked for an unmatched line.
const withBillFigures = (staged, billLine) => withExtras({
  ...staged, receivedQty: String(billLine.receivedQty), freeQty: String(billLine.freeQty || 0), rate: String(billLine.rate ?? staged.rate),
  ...(billLine.mrp ? { mrp: String(billLine.mrp) } : {}), discountPercent: String(billLine.discountPercent || 0), batchNo: billLine.batchNo || '', expiryDate: billLine.expiryDate || '',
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

function GrnEditor({ grn, bill, initialPoId, onDone, onCancel }) {
  const api = usePurchaseApi();
  const isAdmin = useIsAdmin();
  const { suppliers, options: supplierOptions } = useSupplierOptions();
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [source, setSource] = useState(grn ? (grn.poId ? 'po' : 'direct') : bill ? 'direct' : 'po');
  const draft = bill?.grnDraft;
  const [openPos, setOpenPos] = useState([]);
  const [head, setHead] = useState(() => ({
    poId: grn?.poId ? String(grn.poId) : initialPoId || null, supplierId: grn?.supplier ? String(grn.supplier.id) : draft?.supplierId ? String(draft.supplierId) : null, date: grn?.date || todayText(),
    updateProductMasterPrices: grn?.updateProductMasterPrices ?? (grn == null),
    invoiceAvailable: grn?.invoiceAvailable ?? !!draft, supplierInvoiceNo: grn?.supplierInvoiceNo || draft?.supplierInvoiceNo || '', supplierInvoiceDate: grn?.supplierInvoiceDate || draft?.supplierInvoiceDate || '',
    vehicleNo: grn?.vehicleNo || (draft?.vehicleNo || '').toUpperCase().slice(0, 30), remarks: grn?.remarks || draft?.remarks || '', creditNoteExpected: grn?.creditNoteExpected ?? false, excessReason: grn?.excessReason || '',
  }));
  // Bill lines that matched no product: the owner picks the product for each (tap the line, then search).
  const [billLines, setBillLines] = useState(() => (draft?.lines || []).map((line, index) => ({ ...line, index })).filter(line => !line.variantId || !line.product));
  const [billLineIndex, setBillLineIndex] = useState(null);
  const [discarding, setDiscarding] = useState(false);
  const [lines, setLines] = useState(() => draft ? draft.lines.flatMap((line, index) => (line.variantId && line.product ? [fromBillLine(line, index)] : [])) : (grn?.lines || []).map(line => withExtras({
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
  const activeBillLine = billLines.find(line => line.index === billLineIndex) || null;
  const pickProduct = async product => {
    const line = activeBillLine ? { ...withBillFigures(fromProduct(product), activeBillLine), key: `bill-${activeBillLine.index}` } : fromProduct(product);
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
    if (lines.some(line => String(line.variantId) === String(stagedLine.variantId))) { toastError('GRN', null, `${stagedLine.productName} is already on this GRN. Change its quantity there.`); return; }
    setLines(current => [...current, stagedLine]);
    if (activeBillLine && stagedLine.key === `bill-${activeBillLine.index}`) { setBillLines(current => current.filter(line => line.index !== activeBillLine.index)); setBillLineIndex(null); }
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
        const response = await api.post(grn ? PURCHASE.grn(grn.id) : bill ? PURCHASE.importAction(bill.id, 'grn') : PURCHASE.grns, body);
        toastOk('GRN', `${response.data.number} ${post ? 'posted — stock updated' : 'saved as draft'}${bill ? ` from ${bill.draftNumber}` : ''}.`);
        onDone(response.data.id);
      } catch (error) { toastError('GRN', error, 'Could not save the GRN.'); }
      finally { setBusy(''); }
    };
    const skipped = billLines.length;
    if (skipped && !(await new Promise(resolve => Alert.alert('Lines not added', `${skipped} ${skipped === 1 ? 'line' : 'lines'} from the bill ${skipped === 1 ? 'has' : 'have'} no product yet and will be left out of this GRN.`, [{ text: 'Go back', style: 'cancel', onPress: () => resolve(false) }, { text: 'Leave out', style: 'destructive', onPress: () => resolve(true) }], { cancelable: true, onDismiss: () => resolve(false) })))) return;
    if (!post) { run(); return; }
    const units = lines.reduce((sum, line) => sum + toNumber(line.receivedQty) - toNumber(line.rejectedQty) + toNumber(line.freeQty), 0);
    Alert.alert('Post GRN', `Add ${qty(units)} ${units === 1 ? 'unit' : 'units'} to stock? A posted GRN cannot be edited.`, [{ text: 'Go back', style: 'cancel' }, { text: 'Post', onPress: run }]);
  };

  // The bill is not needed (e.g. sent twice, or not a purchase): delete it from the review list.
  const discardBill = () => Alert.alert('Delete this bill?', `${bill.draftNumber} will be removed from the bills to review. Invoice Vision can send it again later.`, [{ text: 'Go back', style: 'cancel' }, {
    text: 'Delete', style: 'destructive', onPress: async () => {
      setDiscarding(true);
      try { await api.post(PURCHASE.importAction(bill.id, 'discard')); toastOk('Invoice Vision', `${bill.draftNumber} deleted.`); onCancel(); }
      catch (error) { toastError('Invoice Vision', error, 'Could not delete the bill.'); }
      finally { setDiscarding(false); }
    },
  }]);

  const editing = editingCell || editingEntry;
  const units = lines.reduce((sum, line) => sum + toNumber(line.receivedQty), 0);
  const headerSummary = [
    { label: 'GRN Date:', value: head.date },
    source === 'po' ? { label: 'PO:', value: poInfo?.number } : null,
    head.invoiceAvailable ? { label: 'Invoice:', value: head.supplierInvoiceNo.trim() } : null,
  ].filter(item => item?.value);
  const emptyText = source === 'po'
    ? (head.poId ? 'Nothing is pending on this purchase order.' : 'Select a purchase order to load its pending products.')
    : head.supplierId ? 'No products yet. Search above or scan a barcode to add the products received.' : 'Select a supplier, then search above to add the products received.';

  return (
    <KeyboardAvoidingView style={grnEditorStyles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onTouchEnd={() => changeEditableRow(null)}>
      <View style={grnEditorStyles.content}>
        {excess && !editing ? (
          <View>
            <Text style={styles.warn}>Some products are received above the pending PO quantity.{isAdmin ? ' Give a reason to allow it.' : ' Only an admin can post this.'}</Text>
            {isAdmin ? <Field label="Reason for excess receipt" value={head.excessReason} onChangeText={value => set('excessReason', value)} maxLength={255} style={grnEditorStyles.excessReason} /> : null}
          </View>
        ) : null}
        <FormHeader title={detailsOpen ? (grn ? `Edit ${grn.number}` : 'Receipt Details') : supplier?.name || 'Receipt Details'}
          summary={supplier?.name ? headerSummary : []} status={grn?.status}
          expanded={detailsOpen} onToggle={() => setDetailsOpen(open => !open)} style={editing && grnEditorStyles.hidden}>
          <ScrollView style={{ maxHeight: Math.max(88, height * 0.32) }} contentContainerStyle={grnEditorStyles.detailsContent}
            nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {!grn && !bill ? <Choice options={[{ value: 'po', label: 'Against a Purchase Order' }, { value: 'direct', label: 'Without Purchase Order' }]} value={source} onChange={changeSource} /> : null}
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
        </FormHeader>
        {bill && !editing ? (
          <Card style={visionStyles.billCard}>
            <Text style={styles.cellStrong}>{`From Invoice Vision · ${bill.draftNumber} · bill ${bill.supplierInvoiceNo} · ${money(bill.grandTotal)}`}</Text>
            {!draft.supplierId ? <Text style={[styles.cell, { color: C.danger }]}>{`Supplier on the bill: ${bill.supplierName}${bill.supplierGstin ? ` (GSTIN ${bill.supplierGstin})` : ''}. Select it above, or add it in Supplier Masters first.`}</Text> : null}
            {bill.flags.filter(flag => !['new_supplier', 'unmatched_lines'].includes(flag.code)).map(flag => <Text key={flag.code} style={[styles.cell, { color: C.danger }]}>{flag.text}</Text>)}
            {billLines.length ? (
              <View style={visionStyles.billLines}>
                <Text style={styles.cell}>{`${billLines.length} ${billLines.length === 1 ? 'line has' : 'lines have'} no product yet. Tap a line, then search the product for it:`}</Text>
                {billLines.map(line => (
                  <Pressable key={line.index} onPress={() => { setStagedLine(null); setBillLineIndex(current => current === line.index ? null : line.index); }}
                    style={[visionStyles.billLine, billLineIndex === line.index && visionStyles.billLineActive]} accessibilityRole="button" accessibilityState={{ selected: billLineIndex === line.index }}>
                    <Text style={styles.cell} numberOfLines={2}>{`${line.description} · ${qty(line.receivedQty)}${line.freeQty ? ` + ${qty(line.freeQty)} free` : ''} × ${money(line.rate)} · GST ${qty(line.gstPercent)}%${line.hsn ? ` · HSN ${line.hsn}` : ''}`}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>
        ) : null}
        <Card style={grnEditorStyles.products}>
          {source === 'direct' ? (
            <View style={[grnEditorStyles.productEntry, editingCell && grnEditorStyles.hidden]}>
              <PurchaseProductEntry supplierId={head.supplierId} disabledHint="Select a supplier first" onInputFocusChange={setEditingEntry} useNumericKeypad
                keypadTopInset={top + 88} fitQuantityFields={!!stagedLine?.purchaseUnit}
                lines={lines} stagedLine={stagedLine} fields={lineFields}
                onPick={pickProduct} onClear={() => setStagedLine(null)} onAdd={addStagedLine}
                onChange={(key, value) => setStagedLine(current => current ? editLine(current, key, value, 'receivedQty') : current)} />
            </View>
          ) : null}
          <Table rows={lines} keyOf={line => line.key} numbered scrollRows scrollColumns scrollToNewRow loading={loadingPo}
            onCellEditingChange={setEditingCell} editableRowKey={editableRowKey}
            onRowPress={line => changeEditableRow(line.key === editableRowKey ? null : line.key)}
            onTouchEnd={event => event.stopPropagation()}
            empty={<Empty icon={source === 'po' ? 'clipboard-list-outline' : 'package-variant-plus'} text={emptyText} />}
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
          {lines.length && !editing ? (
            <LinesSummary count={lines.length} units={units}
              rows={[['Taxable Amount', totals.taxable], ['GST', totals.tax], ['Total GRN Amount', round(totals.taxable + totals.tax), true]]} />
          ) : null}
        </Card>
      </View>
      <View style={[styles.actions, viewStyles.actions, editing && grnEditorStyles.hidden]}>
        <Btn label="Cancel" kind="secondary" onPress={onCancel} />
        {bill ? <Btn label="Delete bill" kind="danger" icon="delete-outline" busy={discarding} disabled={!!busy} onPress={discardBill} /> : null}
        <Btn label="Save draft" kind="secondary" icon="content-save-outline" busy={busy === 'save'} disabled={!!busy || loadingPo} onPress={() => save(false)} />
        <Btn label="Save & post to stock" icon="package-down" busy={busy === 'post'} disabled={!!busy || loadingPo} onPress={() => save(true)} />
      </View>
    </KeyboardAvoidingView>
  );
}
const round = value => Math.round(value * 100) / 100;
const visionStyles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 8, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: 'var(--border-color)', backgroundColor: 'var(--module-field)' },
  barText: { flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: 2 },
  error: { color: C.danger, paddingHorizontal: 14 },
  credits: { paddingHorizontal: 16, marginBottom: 6 },
  billCard: { gap: 4, paddingVertical: 8, borderColor: 'var(--border-color)', backgroundColor: 'var(--module-field)' },
  billLines: { gap: 4, marginTop: 2 },
  billLine: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: 'var(--module-danger)', backgroundColor: 'var(--dropdown-bg)' },
  billLineActive: { borderColor: C.primary, borderWidth: 2, backgroundColor: 'var(--module-selected)' },
});
const walletStyles = StyleSheet.create({
  sheet: { width: 560, maxHeight: '90%' },
  body: { marginTop: 8 },
  bodyContent: { gap: 12 },
  loading: { marginVertical: 24 },
  amount: { flex: 1, minWidth: 140 },
  rowText: { flex: 1 },
  debit: { color: C.danger },
  credit: { color: 'var(--module-success)' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexGrow: 1, flexBasis: 150, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: 'var(--border-color)', backgroundColor: 'var(--module-field)', gap: 2 },
  value: { fontSize: 18, fontWeight: '700', color: 'var(--text-color)' },
  topup: { gap: 8, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: 'var(--border-color)' },
  topupRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' },
});
const grnEditorStyles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  content: { flex: 1, minHeight: 0, paddingHorizontal: 14, paddingBottom: 4, gap: 10 },
  excessReason: { marginTop: 8, marginBottom: 0 },
  productEntry: { paddingHorizontal: 12, paddingTop: 10, backgroundColor: 'var(--module-field)', borderBottomWidth: 1, borderBottomColor: 'var(--border-color)', zIndex: 2 },
  products: { flex: 1, minHeight: 0, padding: 0, paddingBottom: 6, borderColor: 'var(--border-color)', overflow: 'hidden' },
  detailsContent: { paddingTop: 2 },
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
  const toBills = useCallback(() => setView({ mode: 'bills' }), []);
  usePurchaseBack(useCallback(() => {
    if (view.mode === 'bills') { toList(); return true; }
    return backFromView(view.mode, view.bill ? toBills : toList);
  }, [view.mode, view.bill, toList, toBills]));
  return (
    <Screen title={view.mode === 'list' ? 'Goods Receipt Note (GRN)' : view.mode === 'bills' ? 'Bills from Invoice Vision' : 'Goods Receipt Note'} subtitle={view.mode === 'list' ? 'Goods received from suppliers; posting adds them to stock' : undefined}>
      {view.mode === 'list' ? <GrnList key={listKey} initial={{ status: params.status, pendingInvoice: params.pendingInvoice }} onOpen={id => setView({ mode: 'view', id })} onNew={() => setView({ mode: 'edit', grn: null })} onBills={toBills} /> : null}
      {view.mode === 'bills' ? <BillList onBack={toList} onOpen={bill => setView({ mode: 'edit', grn: null, bill })} /> : null}
      {view.mode === 'edit' ? <GrnEditor key={view.grn?.id || (view.bill ? `bill-${view.bill.id}` : `new-${view.poId || ''}`)} grn={view.grn} bill={view.bill} initialPoId={view.poId} onCancel={() => (view.grn ? setView({ mode: 'view', id: view.grn.id }) : view.bill ? toBills() : toList())} onDone={id => setView({ mode: 'view', id })} /> : null}
      {view.mode === 'view' ? <GrnView key={String(view.id)} id={view.id} onBack={toList} onEdit={grn => setView({ mode: 'edit', grn })} /> : null}
    </Screen>
  );
}
