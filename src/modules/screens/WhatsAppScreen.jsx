import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from '../native';
import {  SafeAreaView  } from '../browser'
import {  useFocusEffect, useRoute  } from '../browser'
import { Icon } from '../browser'
import { Toast } from '../browser'
import { CustomHeader } from '../browser'
import { CashfreeCheckoutModal } from '../browser'
import WhatsAppPreview from '../components/WhatsAppPreview';
import {HelperModule} from '../browser'
import ApiServices from '../../api/apiServices'
import { Fonts } from '../browser'
import { businessDateTimeText } from '../../utils/serverClock';
import { AiButton } from '../browser'

const TABS = [{ key: 'compose', label: 'New message', icon: 'message-plus-outline' }, { key: 'history', label: 'Sent messages', icon: 'history' }, { key: 'wallet', label: 'Wallet', icon: 'wallet-outline' }];
const TOPUP_CHOICES = [100, 200, 500, 1000, 2000];
const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const errorText = (error, fallback) => error?.response?.data?.errors || error?.response?.data?.message || fallback;
const MOBILE = /^[6-9]\d{9}$/;
const cleanMobile = raw => {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return MOBILE.test(digits) ? digits : null;
};
const CAMPAIGN_STATUS = {
  queued: { label: 'Sending', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  completed: { label: 'Sent', color: 'var(--module-success)', background: 'var(--module-success-bg)' },
  pending_payment: { label: 'Awaiting payment', color: 'var(--module-warning)', background: 'var(--module-warning-bg)' },
  expired: { label: 'Payment not completed', color: 'var(--module-danger)', background: 'var(--module-error-bg)' },
};
const MESSAGE_STATUS = {
  awaiting_payment: { label: 'Awaiting payment', icon: 'clock-outline', color: 'var(--module-link)' },
  queued: { label: 'Queued', icon: 'clock-outline', color: 'var(--module-link)' },
  sending: { label: 'Sending', icon: 'clock-outline', color: 'var(--module-link)' },
  accepted: { label: 'Sent', icon: 'check', color: 'var(--muted-color)' },
  sent: { label: 'Sent', icon: 'check', color: 'var(--muted-color)' },
  delivered: { label: 'Delivered', icon: 'check-all', color: 'var(--muted-color)' },
  read: { label: 'Read', icon: 'check-all', color: 'var(--module-link)' },
  failed: { label: 'Failed', icon: 'alert-circle-outline', color: 'var(--module-danger)' },
  cancelled: { label: 'Not sent', icon: 'close-circle-outline', color: 'var(--module-link)' },
};
const WALLET_TYPES = { topup: 'Top-up', send: 'Messages sent', refund: 'Refund (not delivered)', adjustment: 'Adjustment by ZenxPOS' };

// WhatsApp messages to the store's customers from the ZenxPOS number. Free messages
// each month come from the plan; the rest cost the per-message price, paid from the
// WhatsApp wallet or online at send time.
export default function WhatsAppScreen() {
  const { getMethod, postMethod } = HelperModule();
  const [overview, setOverview] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('compose');

  const [templateId, setTemplateId] = useState(null);
  const [values, setValues] = useState({});
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState([]);
  const [customerPage, setCustomerPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selected, setSelected] = useState({});
  // Opened from ZenxPOS AI customer groups: start with that group selected.
  const route = useRoute();
  useEffect(() => {
    const picked = route.params?.customers;
    if (!Array.isArray(picked) || !picked.length) return;
    setTab('compose');
    setSelected(Object.fromEntries(picked.filter(customer => cleanMobile(customer.mobile)).map(customer => [customer.id, { id: customer.id, name: customer.name, mobile: customer.mobile }])));
  }, [route.params?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const [typed, setTyped] = useState([]);
  const [numberInput, setNumberInput] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [paymentMode, setPaymentMode] = useState('wallet');
  const [sending, setSending] = useState(false);
  const [checkout, setCheckout] = useState(null);
  const [topupVisible, setTopupVisible] = useState(false);
  const [topupAmount, setTopupAmount] = useState('500');
  const [topupBusy, setTopupBusy] = useState(false);

  const [campaigns, setCampaigns] = useState([]);
  const [detail, setDetail] = useState(null);
  const [wallet, setWallet] = useState(null);

  const template = useMemo(() => templates.find(item => item.id === templateId) || null, [templateId, templates]);
  const selectedList = useMemo(() => Object.values(selected), [selected]);
  const recipientCount = selectedList.length + typed.length;

  const loadOverview = useCallback(async () => {
    const response = await getMethod(ApiServices.zenxposWhatsAppOverview);
    setOverview(response?.data || null);
    return response?.data;
  }, [getMethod]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [, templateResponse] = await Promise.all([loadOverview(), getMethod(ApiServices.zenxposWhatsAppTemplates)]);
      const list = templateResponse?.data?.templates || [];
      setTemplates(list);
      setTemplateId(current => (current && list.some(item => item.id === current) ? current : list[0]?.id ?? null));
    } catch (error) {
      setLoadError(errorText(error, 'Could not load WhatsApp. Pull down to retry.'));
    } finally {
      setLoading(false);
    }
  }, [getMethod, loadOverview]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const loadCustomers = useCallback(async (page = 1, text = search) => {
    setLoadingCustomers(true);
    try {
      const response = await postMethod(ApiServices.zenxposGetCustomers, { searchStr: text, status: '1', page, customerType: '' });
      const rows = response?.data?.customers || [];
      setCustomers(current => (page === 1 ? rows : [...current, ...rows.filter(row => !current.some(item => item.id === row.id))]));
      const pagination = response?.data?.pagination || {};
      setLastPage(Number(pagination.lastPage || pagination.last_page || 1));
      setCustomerPage(page);
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Customers', text2: errorText(error, 'Could not load customers.') });
    } finally {
      setLoadingCustomers(false);
    }
  }, [postMethod, search]);

  const searchTimer = useRef(null);
  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => loadCustomers(1, search), search ? 350 : 0);
    return () => clearTimeout(searchTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Price for the current recipients (free first, then paid), refreshed as they change.
  const quoteTimer = useRef(null);
  useEffect(() => {
    clearTimeout(quoteTimer.current);
    if (!recipientCount || !overview?.enabled) { setQuote(null); return undefined; }
    quoteTimer.current = setTimeout(async () => {
      setQuoting(true);
      try {
        const response = await postMethod(ApiServices.zenxposWhatsAppQuote, { customerIds: selectedList.map(item => item.id), mobiles: typed });
        setQuote(response?.data || null);
      } catch (error) {
        setQuote(null);
        Toast.show({ type: 'error', text1: 'Price', text2: errorText(error, 'Could not work out the price.') });
      } finally {
        setQuoting(false);
      }
    }, 400);
    return () => clearTimeout(quoteTimer.current);
  }, [overview?.enabled, postMethod, recipientCount, selectedList, typed]);

  // Wallet by default; switch to paying online when the wallet cannot cover the send.
  useEffect(() => {
    if (!quote?.paid) return;
    setPaymentMode(current => {
      if (current === 'wallet' && !quote.walletCovers && overview?.onlinePayment) return 'online';
      if (current === 'online' && !overview?.onlinePayment) return 'wallet';
      return current;
    });
  }, [overview?.onlinePayment, quote?.paid, quote?.walletCovers]);

  const loadHistory = useCallback(async () => {
    try {
      const response = await getMethod(ApiServices.zenxposWhatsAppCampaigns, { page: 1 });
      setCampaigns(response?.data?.campaigns || []);
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Sent messages', text2: errorText(error, 'Could not load history.') });
    }
  }, [getMethod]);

  const loadWallet = useCallback(async () => {
    try {
      const response = await getMethod(ApiServices.zenxposWhatsAppWallet, { page: 1 });
      setWallet(response?.data || null);
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Wallet', text2: errorText(error, 'Could not load the wallet.') });
    }
  }, [getMethod]);

  useEffect(() => {
    if (tab === 'history') loadHistory();
    if (tab === 'wallet') loadWallet();
  }, [loadHistory, loadWallet, tab]);

  const toggleCustomer = customer => {
    setSelected(current => {
      const next = { ...current };
      if (next[customer.id]) delete next[customer.id];
      else next[customer.id] = { id: customer.id, name: customer.customerName, mobile: customer.mobile };
      return next;
    });
  };

  const selectPage = () => {
    setSelected(current => {
      const next = { ...current };
      const allSelected = customers.every(customer => next[customer.id]);
      customers.forEach(customer => {
        if (allSelected) delete next[customer.id];
        else if (cleanMobile(customer.mobile)) next[customer.id] = { id: customer.id, name: customer.customerName, mobile: customer.mobile };
      });
      return next;
    });
  };

  const addNumber = () => {
    const mobile = cleanMobile(numberInput);
    if (!mobile) { Toast.show({ type: 'error', text1: 'Mobile number', text2: 'Enter a 10-digit Indian mobile number.' }); return; }
    if (typed.includes(mobile) || selectedList.some(item => cleanMobile(item.mobile) === mobile)) { Toast.show({ type: 'info', text1: 'Already added', text2: mobile }); return; }
    setTyped(current => [...current, mobile]);
    setNumberInput('');
  };

  const resetCompose = () => { setSelected({}); setTyped([]); setValues({}); setQuote(null); };

  const missingField = template?.variables?.find(variable => !String(values[variable.key] || '').trim());
  const canSend = overview?.canSend && overview?.providerReady && template && !missingField && recipientCount > 0 && quote && !quoting && !sending
    && (quote.paid === 0 || (paymentMode === 'wallet' ? quote.walletCovers : overview?.onlinePayment));

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      const response = await postMethod(ApiServices.zenxposWhatsAppSend, {
        templateId: template.id, values, customerIds: selectedList.map(item => item.id), mobiles: typed,
        paymentMode: quote.paid ? paymentMode : 'wallet', expectedAmountPaise: quote.amountPaise,
      });
      const data = response?.data;
      if (data?.status === 'pending_payment' && data.payment) {
        setCheckout({ ...data.payment, kind: 'campaign', count: data.quote?.recipients });
        return;
      }
      Toast.show({ type: 'success', text1: 'Messages are on their way', text2: `${data?.quote?.recipients ?? recipientCount} customer${(data?.quote?.recipients ?? recipientCount) === 1 ? '' : 's'} · track them in Sent messages.` });
      resetCompose();
      loadOverview().catch(() => {});
    } catch (error) {
      const code = error?.response?.data?.data?.code;
      if (code === 'QUOTE_CHANGED' || code === 'INSUFFICIENT_WALLET') {
        const next = error.response.data.data.quote;
        setQuote(current => ({ ...current, ...next, walletCovers: code !== 'INSUFFICIENT_WALLET' && current?.walletCovers }));
        if (code === 'INSUFFICIENT_WALLET' && overview?.onlinePayment) setPaymentMode('online');
        loadOverview().catch(() => {});
      }
      Toast.show({ type: code ? 'info' : 'error', text1: code === 'QUOTE_CHANGED' ? 'Price updated' : 'Not sent', text2: errorText(error, 'Could not send the messages.') });
    } finally {
      setSending(false);
    }
  };

  const verifyPayment = useCallback(async orderId => {
    const response = await postMethod(ApiServices.zenxposWhatsAppVerifyPayment, { orderId });
    return response?.data;
  }, [postMethod]);

  const onPaid = useCallback(async result => {
    const kind = checkout?.kind;
    setCheckout(null);
    if (kind === 'campaign') {
      Toast.show({ type: 'success', text1: 'Payment received', text2: 'Your messages are on their way.' });
      resetCompose();
    } else {
      Toast.show({ type: 'success', text1: 'Wallet topped up', text2: `Balance ${money(result?.wallet)}` });
      setTopupVisible(false);
      loadWallet();
    }
    loadOverview().catch(() => {});
  }, [checkout?.kind, loadOverview, loadWallet]);

  const startTopup = async () => {
    const amount = Number(topupAmount);
    if (!Number.isInteger(amount) || amount < (overview?.topup?.min ?? 100) || amount > (overview?.topup?.max ?? 50000)) {
      Toast.show({ type: 'error', text1: 'Top-up amount', text2: `Enter a whole amount between ₹${overview?.topup?.min ?? 100} and ₹${overview?.topup?.max ?? 50000}.` });
      return;
    }
    setTopupBusy(true);
    try {
      const response = await postMethod(ApiServices.zenxposWhatsAppTopup, { amount });
      setCheckout({ ...response?.data, kind: 'topup' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Top-up', text2: errorText(error, 'Could not start the payment.') });
    } finally {
      setTopupBusy(false);
    }
  };

  const openCampaign = async campaign => {
    try {
      const response = await getMethod(ApiServices.zenxposWhatsAppCampaign(campaign.id));
      setDetail(response?.data || null);
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Campaign', text2: errorText(error, 'Could not load the messages.') });
    }
  };

  const previewName = selectedList[0]?.name || (selectedList.length || typed.length ? 'Customer' : 'Ravi Kumar');
  const previewTo = recipientCount ? (recipientCount === 1 ? (selectedList[0]?.name || `+91 ${typed[0]}`) : `${recipientCount} customers`) : '';

  if (loading && !overview) {
    return <SafeAreaView style={styles.safe}><CustomHeader /><View style={styles.center}><ActivityIndicator size="large" color='var(--module-link)' /></View></SafeAreaView>;
  }

  if (!overview) {
    return (
      <SafeAreaView style={styles.safe}>
        <CustomHeader />
        <ScrollView contentContainerStyle={styles.center} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
          <Icon name="whatsapp" size={42} color='var(--module-link)' />
          <Text style={styles.emptyTitle}>{loadError || 'WhatsApp is unavailable right now.'}</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!overview.enabled) {
    return (
      <SafeAreaView style={styles.safe}>
        <CustomHeader />
        <View style={styles.center}>
          <View style={styles.lockBadge}><Icon name="whatsapp" size={34} color='var(--module-success)' /></View>
          <Text style={styles.emptyTitle}>WhatsApp messaging is not enabled for your store</Text>
          <Text style={styles.emptyText}>Send offers, wishes and reminders to your customers on WhatsApp. Contact ZenxPOS support to turn it on.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const freePercent = overview.quota ? Math.min(100, Math.round((overview.freeUsed / overview.quota) * 100)) : 100;

  return (
    <SafeAreaView style={styles.safe}>
      <CustomHeader />
      <View style={styles.page}>
        <View style={styles.topRow}>
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <Icon name="whatsapp" size={24} color='var(--module-success)' />
              <Text style={styles.title}>WhatsApp</Text>
              {overview.simulated ? <View style={styles.testChip}><Text style={styles.testChipText}>Test mode · not delivered</Text></View> : null}
            </View>
            <Text style={styles.subtitle}>Messages go from the ZenxPOS WhatsApp number with {overview.storeName}'s name.</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Free messages · {overview.month}</Text>
            <Text style={styles.cardValue}>{overview.freeRemaining} <Text style={styles.cardUnit}>left of {overview.quota}</Text></Text>
            <View style={styles.meter}><View style={[styles.meterFill, { width: `${freePercent}%` }]} /></View>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Each extra message</Text>
            <Text style={styles.cardValue}>{money(overview.price)}</Text>
            <Text style={styles.cardHint}>after the free ones are used</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>WhatsApp wallet</Text>
            <View style={styles.walletRow}>
              <Text style={styles.cardValue}>{money(overview.wallet)}</Text>
              {overview.canSend ? (
                <TouchableOpacity style={styles.topupButton} onPress={() => setTopupVisible(true)} disabled={!overview.onlinePayment}>
                  <Icon name="plus" size={14} color="#FFFFFF" />
                  <Text style={styles.topupText}>Top up</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <Text style={styles.cardHint}>≈ {overview.price ? Math.floor(overview.wallet / overview.price) : 0} paid messages</Text>
          </View>
        </View>

        {!overview.providerReady ? <Banner tone="warn" text="ZenxPOS is still setting up WhatsApp sending. You can prepare messages; sending opens soon." /> : null}
        {!overview.canSend ? <Banner tone="info" text="Only a store admin can send messages or top up the wallet. You can view templates and history." /> : null}

        <View style={styles.tabs}>
          {TABS.map(item => (
            <TouchableOpacity key={item.key} style={[styles.tab, tab === item.key && styles.tabActive]} onPress={() => setTab(item.key)}>
              <Icon name={item.icon} size={16} color={tab === item.key ? '#FFFFFF' : 'var(--module-link)'} />
              <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'compose' ? (
          <View style={styles.compose}>
            <View style={[styles.panel, styles.templatePanel]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={[styles.panelTitle, { marginBottom: 0 }]}>1 · Pick a template</Text>
                <AiButton feature="waWriter" small />
              </View>
              <ScrollView style={styles.templateList} nestedScrollEnabled>
                {templates.map(item => (
                  <TouchableOpacity key={item.id} style={[styles.templateItem, templateId === item.id && styles.templateItemActive]} onPress={() => setTemplateId(item.id)}>
                    <Icon name={templateId === item.id ? 'radiobox-marked' : 'radiobox-blank'} size={18} color={templateId === item.id ? 'var(--module-link)' : 'var(--module-link)'} />
                    <View style={styles.flex}>
                      <Text style={styles.templateName}>{item.name}</Text>
                      <Text style={styles.templateBody} numberOfLines={2}>{item.body}</Text>
                    </View>
                    <Text style={styles.categoryChip}>{item.category === 'utility' ? 'Update' : 'Offer'}</Text>
                  </TouchableOpacity>
                ))}
                {!templates.length ? <Text style={styles.muted}>No templates yet. ZenxPOS will add them soon.</Text> : null}
              </ScrollView>
              {template?.variables?.length ? (
                <View style={styles.fields}>
                  <Text style={styles.fieldsTitle}>Fill in the blanks</Text>
                  {template.variables.map(variable => (
                    <View key={variable.key} style={styles.field}>
                      <Text style={styles.fieldLabel}>{variable.label}</Text>
                      <TextInput
                        style={styles.input}
                        value={values[variable.key] || ''}
                        maxLength={200}
                        placeholder={variable.label}
                        placeholderTextColor='var(--muted-color)'
                        onChangeText={text => setValues(current => ({ ...current, [variable.key]: text.replace(/[\r\n\t]+/g, ' ') }))}
                      />
                    </View>
                  ))}
                  <Text style={styles.hint}>Customer name and store name are filled in automatically.</Text>
                </View>
              ) : null}
            </View>

            <View style={[styles.panel, styles.recipientPanel]}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>2 · Choose customers</Text>
                <Text style={styles.selectedCount}>{recipientCount} selected</Text>
              </View>
              <View style={styles.searchBox}>
                <Icon name="magnify" size={18} color='var(--module-link)' />
                <TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search name or mobile" placeholderTextColor='var(--muted-color)' />
              </View>
              <View style={styles.listHeader}>
                <TouchableOpacity onPress={selectPage} disabled={!customers.length}>
                  <Text style={styles.link}>{customers.length && customers.every(customer => selected[customer.id]) ? 'Clear these' : 'Select all shown'}</Text>
                </TouchableOpacity>
                {recipientCount ? <TouchableOpacity onPress={() => { setSelected({}); setTyped([]); }}><Text style={styles.linkDanger}>Clear all</Text></TouchableOpacity> : null}
              </View>
              <FlatList
                style={styles.customerList}
                data={customers}
                keyExtractor={item => String(item.id)}
                nestedScrollEnabled
                onEndReachedThreshold={0.4}
                onEndReached={() => { if (!loadingCustomers && customerPage < lastPage) loadCustomers(customerPage + 1); }}
                ListEmptyComponent={loadingCustomers ? <ActivityIndicator color='var(--module-link)' style={styles.listSpinner} /> : <Text style={styles.muted}>No customers found.</Text>}
                ListFooterComponent={loadingCustomers && customers.length ? <ActivityIndicator color='var(--module-link)' style={styles.listSpinner} /> : null}
                renderItem={({ item }) => {
                  const valid = Boolean(cleanMobile(item.mobile));
                  const checked = Boolean(selected[item.id]);
                  return (
                    <TouchableOpacity style={[styles.customerRow, !valid && styles.disabledRow]} onPress={() => valid && toggleCustomer(item)} disabled={!valid}>
                      <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20} color={checked ? 'var(--module-link)' : 'var(--module-link)'} />
                      <View style={styles.flex}>
                        <Text style={styles.customerName} numberOfLines={1}>{item.customerName || 'Customer'}</Text>
                        <Text style={styles.customerMobile}>{valid ? `+91 ${item.mobile}` : `${item.mobile || 'No mobile'} · not a valid number`}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
              <View style={styles.addNumber}>
                <TextInput style={[styles.input, styles.flex]} value={numberInput} onChangeText={setNumberInput} placeholder="Add a number not in customers" placeholderTextColor='var(--muted-color)' keyboardType="phone-pad" maxLength={15} onSubmitEditing={addNumber} />
                <TouchableOpacity style={styles.addButton} onPress={addNumber}><Icon name="plus" size={18} color="#FFFFFF" /></TouchableOpacity>
              </View>
              {typed.length ? (
                <View style={styles.chips}>
                  {typed.map(mobile => (
                    <TouchableOpacity key={mobile} style={styles.chip} onPress={() => setTyped(current => current.filter(item => item !== mobile))}>
                      <Text style={styles.chipText}>+91 {mobile}</Text>
                      <Icon name="close" size={12} color='var(--module-link)' />
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </View>

            <View style={[styles.panel, styles.previewPanel]}>
              <Text style={styles.panelTitle}>3 · Preview & send</Text>
              <View style={styles.previewBox}>
                <WhatsAppPreview body={template?.body} values={{ ...values, customer_name: previewName, store_name: overview.storeName }} recipientLabel={previewTo} />
              </View>
              <View style={styles.costBox}>
                {quoting ? <ActivityIndicator color='var(--module-link)' /> : quote ? (
                  <>
                    <CostRow label={`Free (${overview.month})`} value={`${quote.free} message${quote.free === 1 ? '' : 's'}`} />
                    <CostRow label={`Paid · ${quote.paid} × ${money(quote.price)}`} value={money(quote.amount)} strong />
                    {quote.skipped?.invalid || quote.skipped?.duplicate ? <Text style={styles.hint}>Skipped {quote.skipped.invalid ? `${quote.skipped.invalid} invalid` : ''}{quote.skipped.invalid && quote.skipped.duplicate ? ', ' : ''}{quote.skipped.duplicate ? `${quote.skipped.duplicate} repeated` : ''} number{(quote.skipped.invalid + quote.skipped.duplicate) === 1 ? '' : 's'}.</Text> : null}
                    {quote.paid ? (
                      <View style={styles.payModes}>
                        <PayMode active={paymentMode === 'wallet'} disabled={!quote.walletCovers} icon="wallet-outline" title="Wallet" subtitle={quote.walletCovers ? `Balance ${money(quote.wallet)}` : `Only ${money(quote.wallet)}`} onPress={() => setPaymentMode('wallet')} />
                        <PayMode active={paymentMode === 'online'} disabled={!overview.onlinePayment} icon="credit-card-outline" title="Pay now" subtitle="UPI, card, netbanking" onPress={() => setPaymentMode('online')} />
                      </View>
                    ) : null}
                  </>
                ) : <Text style={styles.muted}>Select customers to see the price.</Text>}
              </View>
              {missingField ? <Text style={styles.hint}>Fill in “{missingField.label}” to send.</Text> : null}
              <TouchableOpacity style={[styles.sendButton, !canSend && styles.disabled]} onPress={send} disabled={!canSend}>
                {sending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Icon name="send" size={18} color="#FFFFFF" />}
                <Text style={styles.sendText} numberOfLines={1}>
                  {!quote ? 'Send' : quote.paid ? `${paymentMode === 'online' ? 'Pay & send' : 'Send'} to ${quote.recipients} · ${money(quote.amount)}` : `Send to ${quote.recipients} · Free`}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {tab === 'history' ? (
          <FlatList
            style={styles.panel}
            data={campaigns}
            keyExtractor={item => String(item.id)}
            refreshControl={<RefreshControl refreshing={false} onRefresh={loadHistory} />}
            ListEmptyComponent={<Text style={styles.muted}>No messages sent yet.</Text>}
            renderItem={({ item }) => {
              const status = CAMPAIGN_STATUS[item.status] || CAMPAIGN_STATUS.queued;
              return (
                <TouchableOpacity style={styles.historyRow} onPress={() => openCampaign(item)}>
                  <View style={styles.flex}>
                    <Text style={styles.templateName}>{item.templateName}</Text>
                    <Text style={styles.customerMobile}>{businessDateTimeText(item.createdAt)} · {item.recipientCount} customer{item.recipientCount === 1 ? '' : 's'}</Text>
                  </View>
                  <Text style={styles.historyStat}>✓ {item.sentCount}{item.failedCount ? `  ✕ ${item.failedCount}` : ''}</Text>
                  <Text style={styles.historyAmount}>{item.amountPaise ? money(item.amount) : 'Free'}{item.refundedPaise ? `\n${money(item.refunded)} refunded` : ''}</Text>
                  <View style={[styles.statusChip, { backgroundColor: status.background }]}><Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text></View>
                  <Icon name="chevron-right" size={20} color='var(--module-link)' />
                </TouchableOpacity>
              );
            }}
          />
        ) : null}

        {tab === 'wallet' ? (
          <View style={[styles.panel, styles.flex]}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Balance {money(wallet?.wallet ?? overview.wallet)}</Text>
              {overview.canSend ? <TouchableOpacity style={styles.topupButton} onPress={() => setTopupVisible(true)} disabled={!overview.onlinePayment}><Icon name="plus" size={14} color="#FFFFFF" /><Text style={styles.topupText}>Top up</Text></TouchableOpacity> : null}
            </View>
            <FlatList
              data={wallet?.transactions || []}
              keyExtractor={item => String(item.id)}
              refreshControl={<RefreshControl refreshing={false} onRefresh={loadWallet} />}
              ListEmptyComponent={<Text style={styles.muted}>No wallet activity yet. Top up to pay for messages beyond your free ones.</Text>}
              renderItem={({ item }) => (
                <View style={styles.historyRow}>
                  <Icon name={item.amount >= 0 ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'} size={22} color={item.amount >= 0 ? 'var(--module-success)' : 'var(--module-danger)'} />
                  <View style={styles.flex}>
                    <Text style={styles.templateName}>{WALLET_TYPES[item.type] || item.type}</Text>
                    <Text style={styles.customerMobile}>{businessDateTimeText(item.createdAt)}{item.note ? ` · ${item.note}` : ''}</Text>
                  </View>
                  <Text style={[styles.historyAmount, item.amount >= 0 ? styles.credit : styles.debit]}>{item.amount >= 0 ? '+' : '−'}{money(Math.abs(item.amount))}</Text>
                  <Text style={styles.balanceAfter}>Bal. {money(item.balanceAfter)}</Text>
                </View>
              )}
            />
          </View>
        ) : null}
      </View>

      <Modal visible={topupVisible && !checkout} transparent animationType="fade" onRequestClose={() => setTopupVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Top up WhatsApp wallet</Text>
            <Text style={styles.emptyText}>Each message beyond your free ones costs {money(overview.price)}. Undelivered paid messages are refunded to the wallet.</Text>
            <View style={styles.amountChips}>
              {TOPUP_CHOICES.map(amount => (
                <TouchableOpacity key={amount} style={[styles.amountChip, Number(topupAmount) === amount && styles.amountChipActive]} onPress={() => setTopupAmount(String(amount))}>
                  <Text style={[styles.amountChipText, Number(topupAmount) === amount && styles.amountChipTextActive]}>₹{amount}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} value={topupAmount} onChangeText={text => setTopupAmount(text.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} placeholder="Amount in ₹" placeholderTextColor='var(--muted-color)' />
            <Text style={styles.hint}>≈ {overview.price ? Math.floor(Number(topupAmount || 0) / overview.price) : 0} messages</Text>
            <View style={styles.dialogActions}>
              <TouchableOpacity style={styles.secondaryButton} onPress={() => setTopupVisible(false)}><Text style={styles.secondaryText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.primaryButton, topupBusy && styles.disabled]} onPress={startTopup} disabled={topupBusy}>
                {topupBusy ? <ActivityIndicator color="#FFFFFF" size="small" /> : null}
                <Text style={styles.primaryText}>Pay ₹{Number(topupAmount || 0)}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(detail)} transparent animationType="fade" onRequestClose={() => setDetail(null)}>
        <View style={styles.overlay}>
          <View style={[styles.dialog, styles.detailDialog]}>
            <View style={styles.panelHeader}>
              <Text style={styles.dialogTitle}>{detail?.campaign?.templateName}</Text>
              <TouchableOpacity onPress={() => setDetail(null)}><Icon name="close" size={22} color='var(--muted-color)' /></TouchableOpacity>
            </View>
            <Text style={styles.customerMobile}>{detail ? `${businessDateTimeText(detail.campaign.createdAt)} · ${detail.campaign.freeCount} free · ${detail.campaign.paidCount} paid (${money(detail.campaign.amount)})` : ''}</Text>
            <FlatList
              style={styles.detailList}
              data={detail?.messages || []}
              keyExtractor={item => String(item.id)}
              renderItem={({ item }) => {
                const status = MESSAGE_STATUS[item.status] || MESSAGE_STATUS.queued;
                return (
                  <View style={styles.historyRow}>
                    <View style={styles.flex}>
                      <Text style={styles.customerName}>{item.customerName || 'Customer'} · +91 {item.mobile}</Text>
                      {item.error ? <Text style={styles.errorText}>{item.error}</Text> : null}
                    </View>
                    <Text style={styles.chargeText}>{item.charge === 'free' ? 'Free' : 'Paid'}</Text>
                    <Icon name={status.icon} size={16} color={status.color} />
                    <Text style={[styles.messageStatus, { color: status.color }]}>{status.label}</Text>
                  </View>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      <CashfreeCheckoutModal
        checkout={checkout}
        title={checkout?.kind === 'topup' ? 'Top up WhatsApp wallet' : `Pay for ${checkout?.count ?? ''} WhatsApp messages`}
        verify={verifyPayment}
        onPaid={onPaid}
        onClose={() => { setCheckout(null); loadOverview().catch(() => {}); }}
      />
    </SafeAreaView>
  );
}

function Banner({ tone, text }) {
  const warn = tone === 'warn';
  return (
    <View style={[styles.banner, warn ? styles.bannerWarn : styles.bannerInfo]}>
      <Icon name={warn ? 'progress-wrench' : 'information-outline'} size={16} color={warn ? 'var(--module-warning)' : 'var(--module-link)'} />
      <Text style={[styles.bannerText, warn ? styles.bannerTextWarn : styles.bannerTextInfo]}>{text}</Text>
    </View>
  );
}

function CostRow({ label, value, strong }) {
  return (
    <View style={styles.costRow}>
      <Text style={styles.costLabel}>{label}</Text>
      <Text style={[styles.costValue, strong && styles.costStrong]}>{value}</Text>
    </View>
  );
}

function PayMode({ active, disabled, icon, title, subtitle, onPress }) {
  return (
    <TouchableOpacity style={[styles.payMode, active && styles.payModeActive, disabled && styles.disabled]} onPress={onPress} disabled={disabled}>
      <Icon name={icon} size={18} color={active ? 'var(--module-link)' : 'var(--muted-color)'} />
      <View style={styles.flex}>
        <Text style={[styles.payTitle, active && styles.payTitleActive]}>{title}</Text>
        <Text style={styles.paySubtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'var(--module-field)' },
  page: { flex: 1, padding: 14, gap: 10 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  flex: { flex: 1 },
  topRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  titleBlock: { flex: 1.3, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: Fonts.FigtreeBold, fontSize: 20, color: 'var(--text-color)' },
  subtitle: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: 'var(--muted-color)', marginTop: 4 },
  testChip: { backgroundColor: 'var(--module-field)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  testChipText: { fontFamily: Fonts.FigtreeMedium, fontSize: 11, color: 'var(--module-warning)' },
  card: { flex: 1, backgroundColor: 'var(--dropdown-bg)', borderRadius: 12, borderWidth: 1, borderColor: 'var(--border-color)', padding: 12 },
  cardLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: 'var(--muted-color)' },
  cardValue: { fontFamily: Fonts.FigtreeBold, fontSize: 20, color: 'var(--text-color)', marginTop: 4 },
  cardUnit: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: 'var(--muted-color)' },
  cardHint: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: 'var(--muted-color)', marginTop: 2 },
  meter: { height: 6, borderRadius: 3, backgroundColor: 'var(--module-field)', marginTop: 8, overflow: 'hidden' },
  meterFill: { height: 6, borderRadius: 3, backgroundColor: 'var(--module-success-fill)' },
  walletRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topupButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'var(--blue)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  topupText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: '#FFFFFF' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, padding: 10 },
  bannerWarn: { backgroundColor: 'var(--module-field)' },
  bannerInfo: { backgroundColor: 'var(--module-field)' },
  bannerText: { flex: 1, fontFamily: Fonts.FigtreeMedium, fontSize: 12 },
  bannerTextWarn: { color: 'var(--module-warning)' },
  bannerTextInfo: { color: 'var(--text-color)' },
  credit: { color: 'var(--module-success)' },
  debit: { color: 'var(--module-danger)' },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'var(--blue)', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: 'var(--dropdown-bg)' },
  tabActive: { backgroundColor: 'var(--blue)' },
  tabText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--module-link)' },
  tabTextActive: { color: '#FFFFFF' },
  compose: { flex: 1, flexDirection: 'row', gap: 10 },
  panel: { flex: 1, backgroundColor: 'var(--dropdown-bg)', borderRadius: 12, borderWidth: 1, borderColor: 'var(--border-color)', padding: 12 },
  templatePanel: { flex: 1.05 },
  recipientPanel: { flex: 1.15 },
  previewPanel: { flex: 1 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  panelTitle: { fontFamily: Fonts.FigtreeBold, fontSize: 14, color: 'var(--text-color)', marginBottom: 8 },
  templateList: { flexGrow: 0, maxHeight: '55%' },
  templateItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: 'var(--border-color)', marginBottom: 8 },
  templateItemActive: { borderColor: 'var(--blue)', backgroundColor: 'var(--module-field)' },
  templateName: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: 'var(--text-color)' },
  templateBody: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: 'var(--muted-color)', marginTop: 2 },
  categoryChip: { fontFamily: Fonts.FigtreeMedium, fontSize: 10, color: 'var(--module-link)', backgroundColor: 'var(--module-field)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  fields: { marginTop: 6, gap: 6 },
  fieldsTitle: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--text-color)' },
  field: { gap: 4 },
  fieldLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 11, color: 'var(--muted-color)' },
  input: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: 'var(--text-color)' },
  hint: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: 'var(--muted-color)', marginTop: 4 },
  selectedCount: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--module-success)', marginBottom: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, paddingHorizontal: 10 },
  searchInput: { flex: 1, paddingVertical: 7, fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: 'var(--text-color)' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 6 },
  link: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--module-link)' },
  linkDanger: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--module-danger)' },
  customerList: { flex: 1 },
  listSpinner: { marginVertical: 12 },
  customerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' },
  disabledRow: { opacity: 0.5 },
  customerName: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  customerMobile: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: 'var(--muted-color)' },
  addNumber: { flexDirection: 'row', gap: 6, marginTop: 8 },
  addButton: { width: 38, borderRadius: 8, backgroundColor: 'var(--blue)', alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'var(--module-field)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: Fonts.FigtreeMedium, fontSize: 11, color: 'var(--module-link)' },
  previewBox: { flex: 1, minHeight: 180 },
  costBox: { marginTop: 10, gap: 4 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between' },
  costLabel: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: 'var(--muted-color)' },
  costValue: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: 'var(--text-color)' },
  costStrong: { fontFamily: Fonts.FigtreeBold, fontSize: 14, color: 'var(--text-color)' },
  payModes: { flexDirection: 'row', gap: 6, marginTop: 6 },
  payMode: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, padding: 8 },
  payModeActive: { borderColor: 'var(--blue)', backgroundColor: 'var(--module-field)' },
  payTitle: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--text-color)' },
  payTitleActive: { color: 'var(--module-link)' },
  paySubtitle: { fontFamily: Fonts.FigtreeRegular, fontSize: 10, color: 'var(--muted-color)' },
  sendButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'var(--module-success-fill)', borderRadius: 10, paddingVertical: 12, marginTop: 10 },
  sendText: { fontFamily: Fonts.FigtreeBold, fontSize: 14, color: '#FFFFFF' },
  disabled: { opacity: 0.5 },
  muted: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: 'var(--module-link)', textAlign: 'center', marginVertical: 16 },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' },
  historyStat: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--text-color)', width: 80 },
  historyAmount: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--text-color)', width: 110, textAlign: 'right' },
  balanceAfter: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: 'var(--muted-color)', width: 110, textAlign: 'right' },
  statusChip: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 11 },
  chargeText: { fontFamily: Fonts.FigtreeMedium, fontSize: 11, color: 'var(--muted-color)' },
  messageStatus: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, width: 72 },
  errorText: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: 'var(--module-danger)' },
  overlay: { flex: 1, backgroundColor: 'rgba(16,24,40,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  dialog: { width: 440, maxWidth: '95%', backgroundColor: 'var(--dropdown-bg)', borderRadius: 14, padding: 18, gap: 10 },
  detailDialog: { width: 640, maxHeight: '90%' },
  detailList: { flexGrow: 0 },
  dialogTitle: { fontFamily: Fonts.FigtreeBold, fontSize: 16, color: 'var(--text-color)' },
  amountChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amountChip: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 },
  amountChipActive: { borderColor: 'var(--blue)', backgroundColor: 'var(--blue)' },
  amountChipText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: 'var(--text-color)' },
  amountChipTextActive: { color: '#FFFFFF' },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  secondaryButton: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 18 },
  secondaryText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: 'var(--text-color)' },
  primaryButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'var(--blue)', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 18 },
  primaryText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: '#FFFFFF' },
  lockBadge: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'var(--module-field)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: Fonts.FigtreeBold, fontSize: 16, color: 'var(--text-color)', textAlign: 'center' },
  emptyText: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: 'var(--muted-color)', textAlign: 'center', lineHeight: 18 },
});
