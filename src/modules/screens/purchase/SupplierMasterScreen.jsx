import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Switch, Text, TouchableOpacity, View } from '../../native';
import {  useFocusEffect  } from '../../browser'
import { Icon } from '../../browser'
import { balanceText, errorText, money, PURCHASE, qty, toNumber, usePurchaseApi } from '../../purchase/api';
import SupplierImport from '../../purchase/SupplierImport';
import { Badge, Btn, C, CellInput, Choice, Field, Info, Screen, Select, styles, Table, toastError, toastOk, Toolbar, useSupplierOptions, usePurchaseBack } from '../../purchase/ui';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const GST_TYPES = [{ value: 'registered', label: 'Registered' }, { value: 'composition', label: 'Composition' }, { value: 'unregistered', label: 'Unregistered' }];
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMPTY = { code: '', name: '', contactPerson: '', mobile: '', alternateMobile: '', email: '', stateId: null, address: '', city: '', pincode: '', gstRegistration: 'registered', gstin: '', pan: '', creditDays: '0', discountPercent: '0', paymentTerms: '', openingBalance: '0', visitDay: null, status: 1 };

// Same rules as the server (routes/purchase/service.ts), checked before saving.
export function validateSupplier(form) {
  const errors = {};
  if (!form.code.trim()) errors.code = 'Supplier code is required.';
  if (!form.name.trim()) errors.name = 'Supplier name is required.';
  if (!/^\d{10}$/.test(form.mobile.trim())) errors.mobile = 'Mobile must be 10 digits.';
  if (form.alternateMobile.trim() && !/^\d{10}$/.test(form.alternateMobile.trim())) errors.alternateMobile = 'Alternate mobile must be 10 digits.';
  if (form.email.trim() && !EMAIL.test(form.email.trim())) errors.email = 'Enter a valid email.';
  if (!form.stateId) errors.stateId = 'Select a state.';
  if (form.pincode.trim() && !/^\d{6}$/.test(form.pincode.trim())) errors.pincode = 'Pin code must be 6 digits.';
  const gstin = form.gstin.trim().toUpperCase(), pan = form.pan.trim().toUpperCase();
  if (form.gstRegistration !== 'unregistered' && !gstin) errors.gstin = 'GST No is required for a registered supplier.';
  else if (gstin && !GSTIN.test(gstin)) errors.gstin = 'Enter a valid 15-character GST No.';
  if (pan && !PAN.test(pan)) errors.pan = 'Enter a valid PAN (e.g. ABCDE1234F).';
  else if (pan && GSTIN.test(gstin) && gstin.slice(2, 12) !== pan) errors.pan = 'PAN does not match the GST No.';
  if (!/^\d+$/.test(String(form.creditDays).trim()) || Number(form.creditDays) > 365) errors.creditDays = 'Credit days must be a whole number from 0 to 365.';
  if (String(form.discountPercent).trim() !== '' && (!/^\d+(\.\d{1,2})?$/.test(String(form.discountPercent).trim()) || Number(form.discountPercent) > 100)) errors.discountPercent = 'Discount must be from 0 to 100%.';
  if (!/^\d+(\.\d{1,2})?$/.test(String(form.openingBalance).trim())) errors.openingBalance = 'Opening balance must be 0 or more.';
  return errors;
}

function SupplierForm({ visible, supplier, states, statesLoading, statesError, onReloadStates, onClose, onSaved }) {
  const api = usePurchaseApi();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setErrors({});
    setForm(supplier ? {
      ...EMPTY, ...Object.fromEntries(Object.entries(supplier).map(([key, value]) => [key, value === null ? '' : value])),
      stateId: supplier.stateId ? String(supplier.stateId) : null, visitDay: supplier.visitDay || null, creditDays: String(supplier.creditDays ?? 0), discountPercent: String(supplier.discountPercent ?? 0), openingBalance: String(supplier.openingBalance ?? 0),
    } : EMPTY);
  }, [visible, supplier]);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const onGstin = value => {
    const gstin = value.toUpperCase().replace(/\s/g, '');
    // The PAN is characters 3–12 of the GST No.
    setForm(current => ({ ...current, gstin, pan: GSTIN.test(gstin) && (!current.pan || current.pan === current.gstin.slice(2, 12)) ? gstin.slice(2, 12) : current.pan }));
  };
  const save = async () => {
    const found = validateSupplier(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = { ...form, gstin: form.gstin.trim().toUpperCase(), pan: form.pan.trim().toUpperCase(), creditDays: Number(form.creditDays), discountPercent: Number(form.discountPercent) || 0, openingBalance: Number(form.openingBalance) };
      const response = await api.post(supplier ? PURCHASE.supplier(supplier.id) : PURCHASE.suppliers, body);
      toastOk('Supplier', response?.message || 'Saved.');
      onSaved(response?.data);
    } catch (error) { toastError('Supplier', error, 'Could not save the supplier.'); }
    finally { setBusy(false); }
  };
  const field = (key, label, props = {}) => <Field key={key} label={label} value={String(form[key] ?? '')} onChangeText={value => set(key, value)} error={errors[key]} style={styles.col} {...props} />;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={[styles.sheet, { width: 860, maxHeight: '94%' }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{supplier ? `Edit supplier · ${supplier.code}` : 'New supplier'}</Text>
            <TouchableOpacity onPress={onClose}><Icon name="close" size={22} color={C.muted} /></TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={styles.grid}>
              {field('code', 'Supplier Code *', { autoCapitalize: 'characters', maxLength: 30 })}
              {field('name', 'Supplier Name *', { maxLength: 150 })}
              {field('contactPerson', 'Contact person', { maxLength: 100 })}
            </View>
            <View style={styles.grid}>
              {field('mobile', 'Mobile *', { keyboardType: 'number-pad', maxLength: 10 })}
              {field('alternateMobile', 'Alternate Mobile', { keyboardType: 'number-pad', maxLength: 10 })}
              {field('email', 'Email', { keyboardType: 'email-address', autoCapitalize: 'none', maxLength: 150 })}
            </View>
            <View style={styles.grid}>
              <Select label="State" required value={form.stateId} options={states} placeholder={statesLoading ? 'Loading states…' : 'Select'} loading={statesLoading} loadError={statesError} onReload={onReloadStates} onChange={value => set('stateId', value)} error={errors.stateId} style={styles.col} />
              {field('city', 'City', { maxLength: 100 })}
              {field('pincode', 'Pin Code', { keyboardType: 'number-pad', maxLength: 6 })}
            </View>
            {field('address', 'Address', { multiline: true, maxLength: 1000 })}
            <Text style={styles.label}>GST Registration *</Text>
            <Choice options={GST_TYPES} value={form.gstRegistration} onChange={value => set('gstRegistration', value)} />
            <View style={[styles.grid, { marginTop: 10 }]}>
              <Field label={`GST No${form.gstRegistration === 'unregistered' ? '' : ' *'}`} value={form.gstin} onChangeText={onGstin} error={errors.gstin} style={styles.col}
                autoCapitalize="characters" maxLength={15} editable={form.gstRegistration !== 'unregistered'} placeholder={form.gstRegistration === 'unregistered' ? 'Not registered' : '36ABCDE1234F1Z5'} />
              <Field label="PAN" value={form.pan} onChangeText={value => set('pan', value.toUpperCase())} error={errors.pan} style={styles.col} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" />
              {field('creditDays', 'Credit Days', { keyboardType: 'number-pad', maxLength: 3 })}
              {field('discountPercent', 'Discount %', { keyboardType: 'decimal-pad', maxLength: 6, hint: 'Usual discount from this supplier (for reference)' })}
            </View>
            <View style={styles.grid}>
              {field('openingBalance', 'Opening Balance (₹)', { keyboardType: 'decimal-pad', hint: 'Amount you owe this supplier before using ZenxPOS.' })}
              <Info label="Outstanding" value={supplier ? balanceText(supplier.outstanding) : money(toNumber(form.openingBalance))} style={styles.col} />
              <View style={styles.col} />
            </View>
            <Text style={styles.label}>Day of Visit</Text>
            <Choice options={[{ value: null, label: 'Not fixed' }, ...WEEKDAYS.map(day => ({ value: day, label: day.slice(0, 3) }))]} value={form.visitDay} onChange={value => set('visitDay', value)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
              <Switch value={Number(form.status) === 1} onValueChange={value => set('status', value ? 1 : 0)} />
              <Text style={styles.label}>{Number(form.status) === 1 ? 'Active' : 'Inactive (hidden from new documents)'}</Text>
            </View>
          </ScrollView>
          <View style={styles.actions}>
            <Btn label="Cancel" kind="secondary" onPress={onClose} />
            <Btn label="Save supplier" icon="content-save-outline" busy={busy} onPress={save} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function SuppliersTab() {
  const api = usePurchaseApi();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0, pageSize: 50 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [states, setStates] = useState([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [statesError, setStatesError] = useState('');
  const [editing, setEditing] = useState(undefined);
  const [importing, setImporting] = useState(false);
  const timer = useRef(null);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.suppliers, { search: query, status, page });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total, pageSize: data.pageSize });
    } catch (error) { toastError('Suppliers', error, 'Could not load suppliers.'); }
    finally { setLoading(false); }
  }, [api, query, status]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  // States for the form; loaded again whenever the form opens without them.
  const loadStates = useCallback(async () => {
    setStatesLoading(true);
    setStatesError('');
    try {
      const list = ((await api.get(PURCHASE.states)) || []).map(item => ({ value: String(item.id), label: item.name }));
      setStates(list);
      if (!list.length) setStatesError('The server has no states to show. Contact ZenxPOS support.');
    } catch (error) {
      setStatesError(errorText(error, error?.response ? 'Could not load the list of states.' : 'Could not load the states. Check the internet connection.'));
    } finally { setStatesLoading(false); }
  }, [api]);
  useEffect(() => { loadStates(); }, [loadStates]);
  const openForm = supplier => { if (!states.length && !statesLoading) loadStates(); setEditing(supplier); };
  const onSearch = text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); };

  return (
    <View style={{ flex: 1 }}>
      <Toolbar search={search} onSearch={onSearch} placeholder="Name, code, mobile or GST No" status={status} onStatus={setStatus}
        statuses={[{ value: '', label: 'All' }, { value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]}
        extra={<Btn label="Import from Excel" icon="microsoft-excel" kind="secondary" onPress={() => setImporting(true)} />}
        onNew={() => openForm(null)} newLabel="New supplier" />
      <View style={{ flex: 1, marginHorizontal: 18 }}>
        <Table virtualized rows={rows} loading={loading && !rows.length} onRowPress={openForm} empty="No suppliers yet. Add one, or import them from Excel."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'code', title: 'Code', render: row => <Text style={styles.cellStrong}>{row.code}</Text> },
            { key: 'name', title: 'Supplier', flex: 2.4, render: row => <View><Text style={styles.cellStrong}>{row.name}</Text><Text style={styles.cellSub}>{[row.city, row.stateName].filter(Boolean).join(', ')}</Text></View> },
            { key: 'mobile', title: 'Mobile', flex: 1.2 },
            { key: 'gstin', title: 'GST', flex: 1.8, render: row => <View><Text style={styles.cell}>{row.gstin || 'Unregistered'}</Text>{row.gstRegistration === 'composition' ? <Text style={styles.cellSub}>Composition</Text> : null}</View> },
            { key: 'creditDays', title: 'Credit days', align: 'right' },
            { key: 'discountPercent', title: 'Discount', align: 'right', render: row => (row.discountPercent ? `${row.discountPercent}%` : '—') },
            { key: 'visitDay', title: 'Visit day' },
            { key: 'outstanding', title: 'Outstanding', align: 'right', flex: 1.3, render: row => <Text style={[styles.cellStrong, row.outstanding < 0 && { color: 'var(--module-warning)' }]}>{balanceText(row.outstanding)}</Text> },
            { key: 'status', title: 'Status', align: 'center', render: row => <Badge status={row.status === 1 ? 'active' : 'inactive'} /> },
          ]} />
      </View>
      <SupplierForm visible={editing !== undefined} supplier={editing} states={states} statesLoading={statesLoading} statesError={statesError} onReloadStates={loadStates} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); load(1); }} />
      <SupplierImport visible={importing} onClose={() => setImporting(false)} onImported={() => { setImporting(false); load(1); }} />
    </View>
  );
}

// Per-product buying settings that drive Auto PO.
function ProductSettingsTab() {
  const api = usePurchaseApi();
  const { options: supplierOptions } = useSupplierOptions();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [supplierId, setSupplierId] = useState(null);
  const [dirty, setDirty] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const timer = useRef(null);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await api.get(PURCHASE.productSettings, { search: query, page, ...(supplierId ? { supplierId } : {}) });
      setRows(current => (page === 1 ? data.rows : [...current, ...data.rows]));
      setMeta({ page: data.page, total: data.total });
      if (page === 1) setDirty({});
    } catch (error) { toastError('Product settings', error, 'Could not load products.'); }
    finally { setLoading(false); }
  }, [api, query, supplierId]);
  useFocusEffect(useCallback(() => { load(1); }, [load]));
  const onSearch = text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => setQuery(text.trim()), 350); };
  const edit = (variantId, key, value) => {
    setRows(current => current.map(row => (String(row.variantId) === String(variantId) ? { ...row, [key]: value } : row)));
    setDirty(current => ({ ...current, [variantId]: true }));
  };
  const save = async () => {
    const changed = rows.filter(row => dirty[row.variantId]);
    const bad = changed.find(row => toNumber(row.maxStock) > 0 && toNumber(row.maxStock) < toNumber(row.minStock));
    if (bad) { toastError('Product settings', null, `${bad.productName}: maximum stock must be at least the minimum.`); return; }
    setSaving(true);
    try {
      await api.post(PURCHASE.productSettings, { items: changed.map(row => ({
        variantId: String(row.variantId), preferredSupplierId: row.preferredSupplierId ? String(row.preferredSupplierId) : null, purchaseUnit: row.purchaseUnit || null,
        packSize: toNumber(row.packSize) || 1, minStock: toNumber(row.minStock), maxStock: toNumber(row.maxStock), supplierMoq: toNumber(row.supplierMoq),
        purchaseMultiple: toNumber(row.purchaseMultiple), leadTimeDays: Math.round(toNumber(row.leadTimeDays)), safetyStock: toNumber(row.safetyStock),
        autoPoEnabled: row.autoPoEnabled ? 1 : 0, purchaseRate: toNumber(row.purchaseRate),
      })) });
      toastOk('Product settings', `Saved ${changed.length} product${changed.length === 1 ? '' : 's'}.`);
      setDirty({});
    } catch (error) { toastError('Product settings', error, 'Could not save.'); }
    finally { setSaving(false); }
  };
  const changedCount = Object.keys(dirty).length;
  const num = (key, width = 64, priority) => ({ key, title: TITLES[key], align: 'right', width: width + 4, priority, render: row => <CellInput width={width} value={row[key]} onChange={value => edit(row.variantId, key, value)} /> });

  return (
    <View style={{ flex: 1 }}>
      <Toolbar search={search} onSearch={onSearch} placeholder="Product name or code"
        extra={<>
          <Select value={supplierId} options={supplierOptions} searchFirst placeholder="All suppliers" allowClear onChange={setSupplierId} style={{ width: 220, marginBottom: 0 }} />
          <Btn label={changedCount ? `Save ${changedCount} change${changedCount === 1 ? '' : 's'}` : 'Saved'} icon="content-save-outline" disabled={!changedCount} busy={saving} onPress={save} />
        </>} />
      <Text style={[styles.hint, { marginHorizontal: 18, marginBottom: 8 }]}>Min/Max drive the min-max Auto PO (reorder when Net Stock falls below Min, up to Max). Order multiple rounds the quantity up; Supplier MOQ is the smallest order. Lead time adds days to the average-sales cover.</Text>
      <View style={{ flex: 1, marginHorizontal: 18 }}>
        <Table virtualized rows={rows} loading={loading && !rows.length} keyOf={row => String(row.variantId)} empty="No products found."
          onEndReached={() => { if (!loading && rows.length < meta.total) load(meta.page + 1); }}
          columns={[
            { key: 'product', title: 'Product', flex: 2.6, minWidth: 170, keep: true, render: row => <View><Text style={styles.cellStrong}>{dirty[row.variantId] ? '● ' : ''}{row.productName}</Text><Text style={styles.cellSub}>{row.productCode} · {row.packSizeLabel} · Stock {qty(row.stock)}</Text></View> },
            { key: 'supplier', title: 'Preferred supplier', flex: 2, minWidth: 170, keep: true, render: row => <Select value={row.preferredSupplierId ? String(row.preferredSupplierId) : null} options={supplierOptions} searchFirst placeholder="None" allowClear onChange={value => edit(row.variantId, 'preferredSupplierId', value)} style={{ marginBottom: 0, width: '100%' }} /> },
            num('minStock'), num('maxStock'), num('supplierMoq', 64, 93), num('purchaseMultiple', 64, 94), num('leadTimeDays', 56, 95), num('safetyStock', 64, 92), num('purchaseRate', 80),
            { key: 'last', title: 'Last purchase', flex: 1.4, minWidth: 110, priority: 96, render: row => <View><Text style={styles.cell}>{row.lastPurchaseRate !== null ? money(row.lastPurchaseRate) : '—'}</Text><Text style={styles.cellSub}>{row.lastPurchaseDate || ''}{row.avgPurchaseRate ? ` · avg ${money(row.avgPurchaseRate)}` : ''}</Text></View> },
            { key: 'auto', title: 'Auto PO', align: 'center', width: 64, keep: true, render: row => <Switch value={!!row.autoPoEnabled} onValueChange={value => edit(row.variantId, 'autoPoEnabled', value ? 1 : 0)} /> },
          ]} />
      </View>
    </View>
  );
}
const TITLES = { minStock: 'Min stock', maxStock: 'Max stock', supplierMoq: 'Supplier MOQ', purchaseMultiple: 'Order multiple', leadTimeDays: 'Lead days', safetyStock: 'Safety stock', purchaseRate: 'Rate (₹)' };

export default function SupplierMasterScreen() {
  const [tab, setTab] = useState('suppliers');
  usePurchaseBack(null);
  const tabs = useMemo(() => [{ value: 'suppliers', label: 'Suppliers' }, { value: 'products', label: 'Product reorder settings' }], []);
  return (
    <Screen title="Supplier Masters" subtitle="Suppliers and the buying settings of each product" right={<Choice options={tabs} value={tab} onChange={setTab} />}>
      {tab === 'suppliers' ? <SuppliersTab /> : <ProductSettingsTab />}
    </Screen>
  );
}
