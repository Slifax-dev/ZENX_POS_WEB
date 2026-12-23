import Diagnostics from '../../dashboard/Diagnostics'
import {printHtml} from '../exports'
import ApiServices from '../../api/apiServices'
import { useEffectEvent, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from '../native';
import { AsyncStorage } from '../browser'
import { Icon as MaterialCommunityIcons } from '../browser'
import { BillFormatIcon as BillFormatIcon } from '../icons'
import {  SafeAreaView  } from '../browser'
import { CustomHeader } from '../browser'
import { Fonts } from '../browser'
import {  rS, rV  } from '../browser'
import {HelperModule} from '../browser'

import { GreySettingIcon as GreySettingIcon } from '../icons'
import { Toast } from '../browser'
import { CheckIcon as CheckIcon } from '../icons'
import { UnCheckIcon as UnCheckIcon } from '../icons'
import { DeleteIcon as DeleteIcon } from '../icons'
import { PlusIcon as PlusIcon } from '../icons'
import {  Dropdown  } from '../browser'
import { SearchIcon as SearchIcon } from '../icons'
import { MasterExportButton } from '../browser'
import { PageLeftIcon as PageLeftIcon } from '../icons'
import { PageBackIcon as PageBackIcon } from '../icons'
import { PageNextIcon as PageNextIcon } from '../icons'
import { PageRightIcon as PageRightIcon } from '../icons'
import {  useNavigation  } from '../browser'
import { EditIcon as EditIcon } from '../icons'


import {  KeyboardAwareScrollView  } from '../browser'
import { 
  SESSION_TIMEOUT_STORAGE_KEY,
  SESSION_TIMEOUT_UPDATED_EVENT,
 } from '../browser'

// Maps billFormatNumber (e.g. "BF002") → friendly label
const BILL_FORMAT_LABELS = {
  BF001: 'A4 Retail Bill for Textile Business',
  BF002: 'A4 Retail Bill',
  BF003: '3" Retail Bill',
  BF004: 'A5 Retail Bill',
  BF005: 'A5 Retail Bill for Textile Business',
  BF006: 'A4 GST Bill',
  BF007: 'A4 GST Bill for Textile Business',
  BF008: '3" Thermal Bill',
  // BF009: 'A4 Duplicate Bill',
  // BF010: '3" Bill with QR',
  BF011: '3" Bill without Tax',
};

// ── Reusable billing sub-section heading (icon + unique accent) ──
const BillingSectionHeading = ({ icon, color, title, right }) => (
  <View style={styles.billingSectionHeadingRow}>
    <View style={styles.billingSectionHeadingLeft}>
      <View style={[styles.sectionIconWrap, { backgroundColor: `${color}18` }]}>
        <MaterialCommunityIcons
          name={icon}
          size={14}
          color={color}
        />
      </View>
      <Text style={[styles.billingSectionHeadingText, { color }]}>{title}</Text>
      <View style={[styles.billingSectionAccent, { backgroundColor: color }]} />
    </View>
    {right || null}
  </View>
);

const SettingInput = ({ icon = 'text-box-outline', style, ...inputProps }) => (
  <View style={[styles.input, style]}>
    <View style={styles.inputIcon}>
      <MaterialCommunityIcons name={icon} size={14} color="#FFFFFF" />
    </View>
    <TextInput {...inputProps} style={styles.inputText} />
  </View>
);

const SaveButtonContent = () => (
  <View style={styles.buttonContent}>
    <MaterialCommunityIcons name="content-save-outline" size={15} color="#FFFFFF" />
    <Text style={styles.updateText}>Update Changes</Text>
  </View>
);

const SettingDropdown = ({ icon, wrapperStyle, style, ...dropdownProps }) => (
  <View style={[styles.settingDropdownContainer, wrapperStyle]}>
    <View style={styles.settingDropdownIcon}>
      <MaterialCommunityIcons name={icon} size={14} color="#FFFFFF" />
    </View>
    <Dropdown
      {...dropdownProps}
      style={[styles.settingDropdown, style]}
      placeholderStyle={styles.placeholderStyle}
      selectedTextStyle={styles.selectedTextStyle}
      itemTextStyle={styles.itemTextStyle}
      iconColor='var(--text-color)'
    />
  </View>
);

const OutlineButtonContent = ({ icon, label }) => (
  <View style={styles.buttonContent}>
    <MaterialCommunityIcons name={icon} size={14} color='var(--module-link)' />
    <Text style={styles.testButtonText}>{label}</Text>
  </View>
);
// { label: 'ESC/POS (fast and clear)', value: 'escpos' }, commented
const option = values => values.map(value => ({ label: String(value), value }));
const PRINT_MODES = [{label:'ESC/POS (POS device)',value:'escpos'},{ label: 'Image compatibility mode', value: 'image' }];
const PAPER_WIDTHS = [{ label: '80 mm / 3 inch', value: 80 }, { label: '58 mm / 2 inch', value: 58 }];
const BAUD_RATES = option([1200, 2400, 4800, 9600, 19200, 38400]);
const DATA_BITS = option([7, 8]);
const STOP_BITS = option([1, 2]);
const PARITIES = option(['none', 'even', 'odd']);
const DRAWER_PINS = [{ label: 'Pin 2', value: 0 }, { label: 'Pin 5', value: 1 }];
const SESSION_TIMEOUT_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45];
const BILLING_VIEW_MODE_STORAGE_KEY = 'billingViewMode';

export default function SettingScreen() {
  const navigation = useNavigation();
  const { getMethod, postMethod } = HelperModule();
  const MENU = [
    { id: 'hardware', title: 'Hardware Settings', icon: 'printer' },
    { id: 'integrations', title: 'Payment Integrations', icon: 'credit-card-outline' },
    { id: 'billing', title: 'Billing/Tax', icon: 'receipt' },
    { id: 'billColumns', title: 'Bill Cols. Display', icon: 'view-column' },
    { id: 'billingView', title: 'Billing View', icon: 'view-dashboard-outline' },
    // { id: 'kot', title: 'KOT Settings' },
    { id: 'keyMapping', title: 'Key Mapping', icon: 'keyboard-outline' },
    { id: 'hotKeys', title: 'Hot Keys', icon: 'keyboard' },
    { id: 'sessionTimeout', title: 'Session Timeout', icon: 'timer-outline' },
  ];

  const [selectedMenu, setSelectedMenu] = useState(navigation.route?.params?.section==='hotKeys'?'hotKeys':'hardware');
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(0);
  const [customTimeoutText, setCustomTimeoutText] = useState('');
  const [integrations, setIntegrations] = useState([]);
  const [integrationNote, setIntegrationNote] = useState('');
  const [keyMappings, setKeyMappings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);
  const [billColumns, setBillColumns] = useState([]);
  const [billingViewMode, setBillingViewMode] = useState('table');
  const [, setBillLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [paymentModeData, setPaymentModeData] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState('');

  const [hotKeyList, setHotKeyList] = useState([]);
  const [pagination, setPagination] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [billingDirty, setBillingDirty] = useState(false);
  const [billingData, setBillingData] = useState({
    billPrefix: '',
    billCaption: '',
    paymentModeId: 0,
    paymentModeName: '',
    billFormatNumber: 'BF003',
    refundDays: '',
    discountOnDiscountedItems: 0,
    companyLogoOnBills: 0,
    confirmationToPrintBill: 0,
    askSalesmanCode: 0,
    happyHours: 0,
    askQtyWhileAddingItems: 0,
    printTokenCategoryWise: 0,
    enableSplitSummary: 0,
    resetBillNoAfterDayClose: 0,
    qrCodeInBill: 0,
    exclusiveGstBilling: 0,
    descriptions: []
  });
  const [, setKotData] = useState({
    kotPrefix: '',
    enableKot: 0,
    enableKds: 0,
    printKotCategoryWise: 0,
    enableTakeAway: 0,
    descriptions: []
  });

  const [hardwareData, setHardwareData] = useState({
    printerPath: '',
    networkPath: '',
    kotPrinterPath: '',
    barcodePath: '',
    barcodePrinterName: '',
    barcodePort: '',
    weighingMachineBrand: '',
    weighingMachinePort: '',
    printMode: 'escpos',
    paperWidth: 80,
    weighingBaudRate: 9600,
    weighingDataBits: 8,
    weighingStopBits: 1,
    weighingParity: 'none',
    cashDrawer: 0,
    cashDrawerPin: 0,
    openDrawerAfterSale: 1,
  });





  useEffect(() => {
    AsyncStorage.getItem(SESSION_TIMEOUT_STORAGE_KEY)
      .then(value => {
        const minutes = value === null ? 0 : Number(value);
        const validMinutes = Number.isInteger(minutes) && minutes >= 0 && minutes <= 1440
          ? minutes
          : 5;
        setSessionTimeoutMinutes(validMinutes);
        setCustomTimeoutText(
          validMinutes > 0 && !SESSION_TIMEOUT_OPTIONS.includes(validMinutes)
            ? String(validMinutes)
            : '',
        );
      })
      .catch(error => console.log('SESSION TIMEOUT SETTING LOAD ERROR ===>', error?.message || error));
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(BILLING_VIEW_MODE_STORAGE_KEY)
      .then(value => {
        if (value === 'grid' || value === 'table') setBillingViewMode(value);
      })
      .catch(error => console.log('BILLING VIEW SETTING LOAD ERROR ===>', error?.message || error));
  }, []);

  const updateBillingViewMode = async mode => {
    try {
      await AsyncStorage.setItem(BILLING_VIEW_MODE_STORAGE_KEY, mode);
      setBillingViewMode(mode);
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Could not save setting',
        text2: 'Please try again.',
      });
    }
  };

  const updateSessionTimeout = async minutes => {
    try {
      await AsyncStorage.setItem(SESSION_TIMEOUT_STORAGE_KEY, String(minutes));
      setSessionTimeoutMinutes(minutes);
      window.dispatchEvent(new Event(SESSION_TIMEOUT_UPDATED_EVENT));
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Could not save setting',
        text2: 'Please try again.',
      });
    }
  };

  const saveCustomSessionTimeout = () => {
    const minutes = Number(customTimeoutText);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      Toast.show({
        type: 'error',
        text1: 'Invalid timeout',
        text2: 'Enter a custom duration from 1 to 1440 minutes.',
      });
      return;
    }
    updateSessionTimeout(minutes);
  };

  const getHotKeys = async (pageNumber = 1) => {
    try {
      const activePage = typeof pageNumber === 'number' ? pageNumber : 1;
      setLoading(true);
      setCurrentPage(activePage);
      const payload = {
        searchStr: searchText,
        status: status,
        page: activePage,
      };

      const response = await postMethod(
        ApiServices.zenxposGetHotKey, payload
      );

      if (response?.success) {
        setHotKeyList(response?.data?.hotKeys || []);
        setPagination(response?.data?.pagination || {});
      }
    } catch (error) {
      console.log('GET HOT KEYS ERROR =====>', error.message || error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (id) => {
    try {
      setLoading(true);
      const payload = { id: id };
      const response = await postMethod(ApiServices.zenxposGetHotKeyById, payload);
      if (response?.success) {
        navigation.navigate('AddNewHotKeyScreen', { hotKeyData: response.data });
      }
    } catch (error) {
      console.log('GET HOT KEY BY ID ERROR:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderPagination = () => {
    if (!pagination || pagination.lastPage <= 1) return null;

    const { lastPage } = pagination;

    const getPageNumbers = () => {
      const pages = [];

      if (lastPage <= 7) {
        for (let i = 1; i <= lastPage; i++) {
          pages.push(i);
        }
        return pages;
      }

      if (currentPage <= 3) {
        return [1, 2, 3, 4, '...', lastPage];
      }

      if (currentPage >= lastPage - 2) {
        return [
          1,
          '...',
          lastPage - 3,
          lastPage - 2,
          lastPage - 1,
          lastPage,
        ];
      }
      return [
        1,
        '...',
        currentPage - 1,
        currentPage,
        currentPage + 1,
        '...',
        lastPage,
      ];
    };

    const pages = getPageNumbers();

    return (
      <View style={styles.paginationWrapper}>
        {/* First */}
        <TouchableOpacity
          style={styles.navButton}
          disabled={currentPage === 1}
          onPress={() => getHotKeys(1)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <PageLeftIcon />
            <Text style={styles.navButtonText}> First</Text>
          </View>
        </TouchableOpacity>

        {/* Back */}
        <TouchableOpacity
          style={styles.navButton}
          disabled={currentPage === 1}
          onPress={() => getHotKeys(currentPage - 1)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <PageBackIcon />
            <Text style={styles.navButtonText}> Back</Text>
          </View>
        </TouchableOpacity>

        {/* Page Numbers */}
        {pages.map((page, index) => {
          const key = `${page}-${index}`;
          if (page === '...') {
            return (
              <View key={key} style={styles.pageButton}>
                <Text style={styles.pageButtonText}>...</Text>
              </View>
            );
          }

          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.pageButton,
                currentPage === page && styles.activePageButton,
              ]}
              onPress={() => getHotKeys(page)}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={[
                  styles.pageButtonText,
                  currentPage === page && styles.activePageButtonText,
                ]}
              >
                {page}
              </Text>
            </TouchableOpacity>
          );
        })}

        {/* Next */}
        <TouchableOpacity
          style={styles.navButton}
          disabled={currentPage === lastPage}
          onPress={() => getHotKeys(currentPage + 1)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.navButtonText}>Next </Text>
            <PageNextIcon />
          </View>
        </TouchableOpacity>

        {/* Last */}
        <TouchableOpacity
          style={styles.navButton}
          disabled={currentPage === lastPage}
          onPress={() => getHotKeys(lastPage)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.navButtonText}>Last </Text>
            <PageRightIcon />
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderItem = ({ item, index }) => {
    const itemsPerPage = pagination?.perPage || 10;
    const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
    return (
      <View style={styles.tableRow}>
        <Text style={[styles.rowText, { width: '15%' }]}>
          {serialNumber}
        </Text>
        <Text style={[styles.rowText, { width: '20%' }]}>
          {item.productCode}
        </Text>
        <View style={{ width: '20%', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={styles.rowText}>
            {item.productFullName}
          </Text>
          {item.packSize ? (
            <Text style={styles.rowText}>
              {item.packSize}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.rowText, { width: '17%' }]}>
          {item.key}
        </Text>
        <View
          style={{
            width: '15%',
            justifyContent: 'center',
            alignItems: 'center',
          }}>
          <View
            style={[
              styles.statusContainer,
              {
                backgroundColor:
                  item.status === 0
                    ? 'var(--red)'
                    : 'var(--blue)',
              },
            ]}>
            <Text style={styles.statusText}>
              {item.status === 1 ? 'Active' : 'In-Active'}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={{
            width: '15%',
            justifyContent: 'center',
            alignItems: 'center',
          }}
          onPress={() => handleEdit(item.id)}>
          <EditIcon />
        </TouchableOpacity>
      </View>
    );
  };

  const SHORTCUT_KEYS = [
    "F1", "F2", "F3", "F4",
    "F5", "F6", "F7", "F8",
    "F9", "F10", "F11", "F12",
    "ESC", "CLEAR"
  ];

  const statusData = [
    { label: 'Active', value: '1' },
    { label: 'In-Active', value: '0' },
    { label: 'Both', value: '' }
  ];

  useEffect(() => {
    if (selectedMenu!=='keyMapping'||!selectedCard)return
    const capture=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.repeat)return
      if(!/^F([1-9]|1[0-2])$/.test(e.key)&&e.key!=='Escape')return
      e.preventDefault()
      onChangeShortKey(selectedCard.keyMappingId,e.key==='Escape'?'ESC':e.key)
    }
    window.addEventListener('keydown',capture)
    return ()=>window.removeEventListener('keydown',capture)
  }, [selectedCard,selectedMenu]);

  const getKeyMappings = async () => {
    try {
      setLoading(true);

      const response = await getMethod(
        ApiServices.zenxposGetKeyMappings,
      );

      if (response.success) {
        setKeyMappings(response.data);
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };

  const getBillColumns = async () => {
    try {
      setBillLoading(true);

      const response = await getMethod(
        ApiServices.zenxposGetBillCols,
      );

      if (response.success) {
        setBillColumns(response.data || []);
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setBillLoading(false);
    }
  };

  const getBillingSettings = async () => {
    try {
      setLoading(true);
      const response = await getMethod(ApiServices.zenxposGetBillingSettings);

      if (response.success) {
        const sanitizedData = {
          ...response.data,
          allowNegativeInventory: response.data.allowNegativeInventory ?? 1,
          billPrefix: response.data.billPrefix ?? '',
          billCaption: response.data.billCaption ?? '',
          billFormatNumber: response.data.billFormatNumber || 'BF003',
          refundDays: response.data.refundDays ?? '',
          descriptions: response.data.descriptions?.map(item => ({
            ...item,
            description: item.description ?? ''
          })) ?? []
        };
        setBillingData(sanitizedData);
        setBillingDirty(false);
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };

  const getPaymentModes = async () => {
    try {
      const payload = { searchStr: "", status: 1, page: "" };
      const response = await postMethod(ApiServices.zenxposGetPaymentModes, payload);
      if (response.success) {
        const formattedData = response.data.paymentModes.map(item => ({
          label: item.paymentMode,
          value: item.id
        }));
        setPaymentModeData(formattedData);
      }
    } catch (e) {
      console.log("Payment Modes Error:", e);
    }
  };

  const getKotSettings = async () => {
    try {
      setLoading(true);
      const response = await getMethod(ApiServices.zenxposGetKotSettings);
      if (response.success) {
        const sanitizedData = {
          ...response.data,
          kotPrefix: response.data.kotPrefix ?? '',
          descriptions: response.data.descriptions?.map(item => ({
            ...item,
            description: item.description ?? ''
          })) ?? []
        };
        setKotData(sanitizedData);
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };

  const getHardwareSettings = async () => {
    try {
      setLoading(true);
      const response = await getMethod(ApiServices.zenxposGetHardwareSettings);
      if (response.success) {
        const sanitizedData = {
          printerPath: response.data?.printerPath ?? '',
          networkPath: response.data?.networkPath ?? '',
          kotPrinterPath: response.data?.kotPrinterPath ?? '',
          barcodePath: response.data?.barcodePath ?? '',
          barcodePrinterName: response.data?.barcodePrinterName ?? '',
          barcodePort: response.data?.barcodePort ?? '',
          weighingMachineBrand: response.data?.weighingMachineBrand ?? '',
          weighingMachinePort: response.data?.weighingMachinePort ?? '',
          printMode: response.data?.printMode ?? 'escpos',
          paperWidth: response.data?.paperWidth ?? 80,
          weighingBaudRate: response.data?.weighingBaudRate ?? 9600,
          weighingDataBits: response.data?.weighingDataBits ?? 8,
          weighingStopBits: response.data?.weighingStopBits ?? 1,
          weighingParity: response.data?.weighingParity ?? 'none',
          cashDrawer: response.data?.cashDrawer ?? 0,
          cashDrawerPin: response.data?.cashDrawerPin ?? 0,
          openDrawerAfterSale: response.data?.openDrawerAfterSale ?? 1,
        };
        setHardwareData(sanitizedData);
        
      }
    } catch (e) {
      console.log("Hardware Fetch Error:", e);
    } finally {
      setLoading(false);
    }
  };

  const updateHardwareField = (key, value) => {
    setHardwareData(prev => ({ ...prev, [key]: value }));
  };

  const getIntegrations = async () => {
    try {
      setLoading(true);
      const response = await getMethod(ApiServices.zenxposIntegrations);
      setIntegrations(response?.data ?? []);
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Unable to load integrations', text2: e?.response?.data?.errors ?? e.message });
    } finally { setLoading(false); }
  };

  const requestIntegration = async provider => {
    try {
      setLoading(true);
      const response = await postMethod(ApiServices.zenxposRequestIntegration(provider), { notes: integrationNote });
      Toast.show({ type: 'success', text1: 'Request submitted', text2: response.message });
      setIntegrationNote('');
      await getIntegrations();
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Request failed', text2: e?.response?.data?.errors ?? e.message });
    } finally { setLoading(false); }
  };

  const loadMenu = useEffectEvent(() => {
    if (selectedMenu === 'hotKeys') getHotKeys(1);
    if (selectedMenu === 'keyMapping') getKeyMappings();
    if (selectedMenu === 'billColumns') getBillColumns();
    if (selectedMenu === 'billing') {
      getBillingSettings();
      getPaymentModes();
    }
    if (selectedMenu === 'kot') getKotSettings();
    if (selectedMenu === "hardware") getHardwareSettings();
    if (selectedMenu === 'integrations') getIntegrations();
  });
  useEffect(()=>{loadMenu()},[selectedMenu]);

  const updateBillingField = (key, value) => {
    setBillingData(prev => ({ ...prev, [key]: value }));
    setBillingDirty(true);
  };

  const toggleBillingSwitch = (key) => {
    setBillingData(prev => ({ ...prev, [key]: prev[key] === 1 ? 0 : 1 }));
    setBillingDirty(true);
  };

  const handleAddNote = () => {
    setBillingData(prev => ({
      ...prev,
      descriptions: [...prev.descriptions, { id: "", description: "" }]
    }));
    setBillingDirty(true);
  };

  const handleRemoveNote = async (index) => {
    const itemToRemove = billingData.descriptions[index];

    if (itemToRemove.id) {
      try {
        setLoading(true);
        const payload = { id: itemToRemove.id };
        const response = await postMethod(ApiServices.zenxposDeleteBillingDescription, payload);

        if (response.success) {
          Toast.show({ type: 'success', text1: 'Deleted', text2: response.message });
          const newList = [...billingData.descriptions];
          newList.splice(index, 1);
          setBillingData(prev => ({ ...prev, descriptions: newList }));
          setBillingDirty(true);
        } else {
          Toast.show({ type: 'error', text1: 'Error', text2: response.message || 'Could not delete note' });
        }
      } catch (e) {
        console.log("Delete Note Error:", e);
      } finally {
        setLoading(false);
      }
    } else {
      const newList = [...billingData.descriptions];
      newList.splice(index, 1);
      setBillingData(prev => ({ ...prev, descriptions: newList }));
      setBillingDirty(true);
    }
  };

  const handleNoteChange = (text, index) => {
    const newList = [...billingData.descriptions];
    newList[index].description = text;
    setBillingData(prev => ({ ...prev, descriptions: newList }));
    setBillingDirty(true);
  };

  const saveBillingSettings = async () => {
    try {
      setLoading(true);
      const response = await postMethod(ApiServices.zenxposAddBillingSettings, {
        ...billingData,
        billFormatNumber: billingData.billFormatNumber || '',
      });
      if (response.success) {
        Toast.show({ type: 'success', text1: 'Success', text2: response.message });
        setBillingDirty(false);
        getBillingSettings();
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };

  const onToggleBillColumn = id => {
    setBillColumns(prev =>
      prev.map(item =>
        item.billColId === id
          ? {
            ...item,
            appStatus: item.appStatus ? 0 : 1,
          }
          : item,
      ),
    );
  };

  const setDefaultKeys = async () => {
    try {
      setLoading(true);

      const response = await getMethod(
        ApiServices.zenxposDefaultKeyMapping,
      );

      if (response.success) {
        Toast.show({ type: 'success', text1: 'Success', text2: response?.message || 'Brand added successfully' });
        getKeyMappings();
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };

  const setDefaultBillCols = async () => {
    try {
      setLoading(true);

      const response = await getMethod(
        ApiServices.zenxposDefaultBillCols,
      );

      if (response.success) {
        Toast.show({ type: 'success', text1: 'Success', text2: response?.message || 'Brand added successfully' });
        getBillColumns();
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };

  const onChangeShortKey = (id, value) => {
    setKeyMappings(prev =>
      prev.map(item =>
        item.keyMappingId === id
          ? { ...item, shortKey: value }
          : item,
      ),
    );
  };

  const saveKeyMappings = async () => {const used=keyMappings.map(x=>x.shortKey).filter(Boolean);if(new Set(used).size!==used.length)return Toast.show({type:'error',text1:'Choose a different shortcut for each action'})
    try {
      setLoading(true);
      setErrorMessage('');

      const payload = {
        keyMappings: keyMappings.map(item => ({
          keyMappingId: item.keyMappingId,
          shortKey: item.shortKey,
        })),
      };

      const response = await postMethod(
        ApiServices.zenxposAddKeyMapping,
        payload,
      );

      if (response.success) {
        Toast.show({ type: 'success', text1: 'Success', text2: response?.message || 'Key mappings saved successfully.' });
      } else {
        setErrorMessage(
          response?.errors || response?.message || 'Something went wrong.'
        );
      }
    } catch (error) {
      console.log(error);

      setErrorMessage(
        error?.response?.data?.errors ||
        error?.response?.data?.message ||
        error?.message ||
        'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  };

  const saveHardwareSettings = async () => {
    try {
      setLoading(true);
      const response = await postMethod(ApiServices.zenxposAddHardwareSettings, hardwareData);
      if (response.success) {
        Toast.show({ type: 'success', text1: 'Success', text2: response.message });
      }
    } catch (e) {
      console.log("Hardware Save Error:", e);
    } finally {
      setLoading(false);
    }
  };

  const runHardwareTest = () => {const width=Number(hardwareData.paperWidth)===58?58:80;printHtml(`<!doctype html><html><head><title>Printer test</title><style>@page{margin:0}body{width:${width-8}mm;margin:4mm auto;text-align:center;font:12px monospace}hr{border:0;border-top:1px dashed black}</style></head><body><h2>ZENX POS</h2>Printer test · ${width} mm<hr>0123456789<br>ABCDEFGHIJKLMNOPQRSTUVWXYZ<hr>Tea 2 x 25.00 = 50.00<br><strong>Total 50.00</strong><hr>End of test</body></html>`)}
  const saveBillColumns = async () => {
    try {
      setLoading(true);

      const payload = {
        billCols: billColumns.map(item => ({
          billColId: item.billColId,
          appStatus: item.appStatus,
        })),
      };

      const response = await postMethod(
        ApiServices.zenxposAddBillCol,
        payload,
      );

      if (response.success) {
        Toast.show({
          type: 'success',
          text1: 'Success',
          text2: response.message,
        });
        getBillColumns();
      }
    } catch (e) { Toast.show({type:'error',text1:'Settings request failed',text2:e.response?.data?.message||e.message}) } finally {
      setLoading(false);
    }
  };




  // ─── Billing helpers ───
  // Default payment mode shown as "COD" when nothing is saved yet
  const codMode = paymentModeData.find(m => String(m.label).toLowerCase().includes('cod'));
  const effectivePaymentModeId =
    billingData.paymentModeId && billingData.paymentModeId !== 0
      ? billingData.paymentModeId
      : (codMode?.value ?? null);

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />
      <View style={styles.subContainer}>
        <View style={styles.sidebar}>
          <View style={styles.settingHeader}>
            <GreySettingIcon />
            <Text style={styles.settingTitle}>Settings</Text>
          </View>

          <View style={styles.divider} />
          <ScrollView
            style={styles.menuScrollView}
            contentContainerStyle={styles.menuScrollContent}
            showsVerticalScrollIndicator
            nestedScrollEnabled
          >
            {MENU.map(item => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={() => setSelectedMenu(item.id)}
                style={[
                  styles.menuItem,
                  selectedMenu === item.id && styles.activeMenu,
                ]}>
                <MaterialCommunityIcons
                  name={item.icon}
                  size={18}
                  color={selectedMenu === item.id ? 'var(--module-link)' : 'var(--muted-color)'}
                />
                <Text
                  style={[
                    styles.menuText,
                    selectedMenu === item.id && styles.activeMenuText,
                  ]}>
                  {item.title}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        <View style={styles.contentContainer}>
          {selectedMenu === 'sessionTimeout' && (
            <KeyboardAwareScrollView
              enableOnAndroid
              extraScrollHeight={rV(16)}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: rV(24), paddingRight: rS(12) }}
            >
              <Text style={styles.sectionTitle}>SESSION TIMEOUT</Text>
              <Text style={styles.sessionTimeoutDescription}>
                Sign out automatically after the selected period without activity. Choose 0 min to keep the session signed in, or enter a custom duration from 1 to 1440 minutes.
              </Text>
              <View style={styles.sessionTimeoutOptions}>
                {SESSION_TIMEOUT_OPTIONS.map(minutes => {
                  const selected = sessionTimeoutMinutes === minutes;
                  return (
                    <TouchableOpacity
                      key={minutes}
                      activeOpacity={0.8}
                      onPress={() => updateSessionTimeout(minutes)}
                      style={[
                        styles.sessionTimeoutOption,
                        selected && styles.sessionTimeoutOptionSelected,
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={minutes === 0 ? 'cancel' : 'timer-outline'}
                        size={15}
                        color={selected ? '#FFFFFF' : 'var(--module-link)'}
                      />
                      <Text
                        style={[
                          styles.sessionTimeoutOptionText,
                          selected && styles.sessionTimeoutOptionTextSelected,
                        ]}
                      >
                        {minutes === 0 ? 'Off · 0 min' : `${minutes} min`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={styles.customTimeoutRow}>
                <View style={styles.customTimeoutInput}>
                  <MaterialCommunityIcons name="timer-outline" size={16} color='var(--module-link)' />
                  <TextInput
                    value={customTimeoutText}
                    onChangeText={text => setCustomTimeoutText(text.replace(/\D/g, '').slice(0, 4))}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="Custom minutes"
                    placeholderTextColor='var(--muted-color)'
                    style={styles.customTimeoutTextInput}
                  />
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={saveCustomSessionTimeout}
                  style={[
                    styles.customTimeoutButton,
                    sessionTimeoutMinutes > 0 && !SESSION_TIMEOUT_OPTIONS.includes(sessionTimeoutMinutes) && styles.sessionTimeoutOptionSelected,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="content-save-outline"
                    size={15}
                    color={sessionTimeoutMinutes > 0 && !SESSION_TIMEOUT_OPTIONS.includes(sessionTimeoutMinutes) ? '#FFFFFF' : 'var(--module-link)'}
                  />
                  <Text
                    style={[
                      styles.sessionTimeoutOptionText,
                      sessionTimeoutMinutes > 0 && !SESSION_TIMEOUT_OPTIONS.includes(sessionTimeoutMinutes) && styles.sessionTimeoutOptionTextSelected,
                    ]}
                  >
                    Set custom
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.sessionTimeoutNote}>
                <MaterialCommunityIcons name="information-outline" size={17} color='var(--muted-color)' />
                <Text style={styles.sessionTimeoutNoteText}>
                  After the timeout, choose Sign in again to come back to the same screen, or Log out.
                </Text>
              </View>
            </KeyboardAwareScrollView>
          )}
          {selectedMenu === 'integrations' && (
            <ScrollView contentContainerStyle={{ paddingBottom: rV(30), paddingRight: rS(12) }}>
              <Text style={styles.sectionTitle}>PAYMENT INTEGRATIONS</Text>
              <Text style={{ color: 'var(--muted-color)', marginBottom: rV(12), fontFamily: Fonts.FigtreeRegular }}>Select a gateway to request activation. ZenxPOS technical support will configure the tenant credentials securely.</Text>
              <SettingInput icon="pencil-outline" style={{ marginBottom: rV(12) }} placeholder="Optional request notes" placeholderTextColor='var(--muted-color)' value={integrationNote} onChangeText={setIntegrationNote} />
              {loading && integrations.length === 0 ? <ActivityIndicator color='var(--module-link)' /> : integrations.map(item => {
                const configured = item.integrationStatus === 'active';
                const pending = item.requestStatus === 'requested' || item.requestStatus === 'in_review';
                return <View key={item.code} style={{ borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, padding: rS(12), marginBottom: rV(10), backgroundColor: 'var(--dropdown-bg)', flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}><Text style={{ fontSize: 16, color: 'var(--text-color)', fontFamily: Fonts.FigtreeBold }}>{item.name}</Text><Text style={{ color: 'var(--muted-color)', marginTop: 4, fontFamily: Fonts.FigtreeRegular }}>{item.description}</Text><Text style={{ color: configured ? 'var(--module-success)' : pending ? 'var(--module-warning)' : 'var(--muted-color)', marginTop: 7, textTransform: 'capitalize', fontFamily: Fonts.FigtreeMedium }}>{configured ? `Active · ${item.environment}` : item.requestStatus?.replace('_', ' ') ?? 'Available'}</Text>{item.adminNotes ? <Text style={{ color: 'var(--module-warning)', marginTop: 4 }}>{item.adminNotes}</Text> : null}</View>
                  <TouchableOpacity disabled={configured || pending || loading} onPress={() => requestIntegration(item.code)} style={{ backgroundColor: configured ? 'var(--module-success-bg)' : pending ? 'var(--orange)' : 'var(--blue)', borderRadius: 6, paddingVertical: rV(7), paddingHorizontal: rS(12), opacity: loading ? 0.6 : 1, flexDirection: 'row', alignItems: 'center', gap: rS(5) }}>
                    <MaterialCommunityIcons name={configured ? 'check-circle-outline' : pending ? 'clock-outline' : 'send-outline'} size={14} color={configured ? 'var(--module-success)' : pending ? 'var(--module-warning)' : '#FFFFFF'} />
                    <Text style={{ color: configured ? 'var(--module-success)' : pending ? 'var(--module-warning)' : '#FFF', fontFamily: Fonts.FigtreeBold }}>{configured ? 'Enabled' : pending ? 'Requested' : 'Request'}</Text>
                  </TouchableOpacity>
                </View>;
              })}
            </ScrollView>
          )}
          {selectedMenu === 'hardware' && (
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{
                  flexGrow: 1,
                  paddingBottom: rV(80),
                  paddingRight: rS(12),
                }}
                showsVerticalScrollIndicator={true}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled={true}
              >
                <Text style={styles.sectionTitle}>HARDWARE SETTINGS</Text>
                <Text style={{color:'var(--text-color)'}}>Select a printer below for direct tests, or use the browser print dialog.</Text>
                <View style={styles.row}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Printer Bluetooth Address / USB ID</Text>
                    <SettingInput
                      icon="bluetooth"
                      style={null}
                      placeholder='e.g. 00:11:22:AA:BB:CC'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.printerPath}
                      onChangeText={(val) => updateHardwareField('printerPath', val)}
                      
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Network Path</Text>
                    <SettingInput
                      icon="lan-connect"
                      style={null}
                      placeholder='Enter Network Path'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.networkPath}
                      onChangeText={(val) => updateHardwareField('networkPath', val)}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Receipt Print Mode</Text>
                    <SettingDropdown icon="printer-outline"  wrapperStyle={null} data={PRINT_MODES} labelField="label" valueField="value" value={hardwareData.printMode} onChange={item => updateHardwareField('printMode', item.value)} placeholder="Select print mode" />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Thermal Paper Width</Text>
                    <SettingDropdown icon="ruler"  wrapperStyle={null} data={PAPER_WIDTHS} labelField="label" valueField="value" value={hardwareData.paperWidth} onChange={item => updateHardwareField('paperWidth', item.value)} placeholder="Select paper width" />
                  </View>
                </View>
                <View style={[styles.divider, { marginBottom: rV(10), borderBottomColor: 'var(--border-color)', borderBottomWidth: 0.5 }]} />

                {/* Barcode Section */}
                <Text style={[styles.sectionTitle, { fontSize: 16 }]}>BARCODE</Text>
                <View style={styles.row}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Barcode Path</Text>
                    <SettingInput
                      icon="barcode-scan"
                      style={null}
                      placeholder='Enter Barcode Path'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.barcodePath}
                      onChangeText={(val) => updateHardwareField('barcodePath', val)}
                      
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Barcode Printer Name</Text>
                    <SettingInput
                      icon="printer"
                      style={null}
                      placeholder='Barcode Printer Name'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.barcodePrinterName}
                      onChangeText={(val) => updateHardwareField('barcodePrinterName', val)}
                      
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Barcode Port</Text>
                    <SettingInput
                      icon="ethernet"
                      style={null}
                      placeholder='Enter Barcode Port'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.barcodePort}
                      onChangeText={(val) => updateHardwareField('barcodePort', val)}
                      
                    />
                  </View>
                </View>

                <View style={[styles.divider, { marginBottom: rV(10), borderBottomColor: 'var(--border-color)', borderBottomWidth: 0.5 }]} />

                {/* Weighing Machine Section */}
                <Text style={[styles.sectionTitle, { fontSize: 16 }]}>WEIGHING MACHINE</Text>
                <View style={styles.row}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Brand </Text>
                    <SettingInput
                      icon="scale"
                      style={null}
                      placeholder='Enter Brand'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.weighingMachineBrand}
                      onChangeText={(val) => updateHardwareField('weighingMachineBrand', val)}
                      
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>USB Port ID</Text>
                    <SettingInput
                      icon="usb"
                      style={styles.disabledHardwareField}
                      placeholder='e.g. 1a86:7523'
                      placeholderTextColor={'var(--muted-color)'}
                      value={hardwareData.weighingMachinePort}
                      onChangeText={(val) => updateHardwareField('weighingMachinePort', val)}
                      editable={false}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Baud Rate</Text>
                    <SettingDropdown icon="speedometer"  wrapperStyle={null} data={BAUD_RATES} labelField="label" valueField="value" value={hardwareData.weighingBaudRate} onChange={item => updateHardwareField('weighingBaudRate', item.value)} />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Data Bits</Text>
                    <SettingDropdown icon="numeric"  wrapperStyle={null} data={DATA_BITS} labelField="label" valueField="value" value={hardwareData.weighingDataBits} onChange={item => updateHardwareField('weighingDataBits', item.value)} />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Stop Bits</Text>
                    <SettingDropdown icon="numeric"  wrapperStyle={null} data={STOP_BITS} labelField="label" valueField="value" value={hardwareData.weighingStopBits} onChange={item => updateHardwareField('weighingStopBits', item.value)} />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Parity</Text>
                    <SettingDropdown icon="swap-horizontal"  wrapperStyle={null} data={PARITIES} labelField="label" valueField="value" value={hardwareData.weighingParity} onChange={item => updateHardwareField('weighingParity', item.value)} />
                  </View>
                </View>

                <View style={[styles.divider, { marginBottom: rV(10), borderBottomColor: 'var(--border-color)', borderBottomWidth: 0.5 }]} />

                {/* Cash Drawer */}
                <View style={[styles.row, { alignItems: 'center' }]}>
                  <Text style={[styles.label, { marginBottom: 0, marginRight: 20 }]}>Cash Drawer</Text>
                  <TouchableOpacity  onPress={() => updateHardwareField('cashDrawer', hardwareData.cashDrawer === 1 ? 0 : 1)}>
                    <View style={[styles.switchOuter, hardwareData.cashDrawer === 1 && styles.switchActive]}>
                      <View style={[styles.switchInner, { alignSelf: hardwareData.cashDrawer === 1 ? 'flex-end' : 'flex-start' }]} />
                    </View>
                  </TouchableOpacity>
                  <View style={[styles.inputGroup, { maxWidth: rS(180) }]}>
                    <Text style={styles.label}>Drawer Connector</Text>
                    <SettingDropdown icon="cash-register" disable={hardwareData.cashDrawer !== 1} wrapperStyle={(hardwareData.cashDrawer !== 1) && styles.disabledHardwareField} data={DRAWER_PINS} labelField="label" valueField="value" value={hardwareData.cashDrawerPin} onChange={item => updateHardwareField('cashDrawerPin', item.value)} />
                  </View>
                  <Text style={[styles.label, { marginBottom: 0 }]}>Open after completed sale</Text>
                  <TouchableOpacity disabled={hardwareData.cashDrawer !== 1} onPress={() => updateHardwareField('openDrawerAfterSale', hardwareData.openDrawerAfterSale === 1 ? 0 : 1)}>
                    <View style={[styles.switchOuter, hardwareData.openDrawerAfterSale === 1 && hardwareData.cashDrawer === 1 && styles.switchActive]}>
                      <View style={[styles.switchInner, { alignSelf: hardwareData.openDrawerAfterSale === 1 ? 'flex-end' : 'flex-start' }]} />
                    </View>
                  </TouchableOpacity>
                </View>

                <View style={styles.testRow}>
                  <Text style={styles.testTitle}>DEVICE DIAGNOSTICS</Text>
                  <TouchableOpacity  style={[styles.testButton, null]} onPress={() => runHardwareTest('printer')}><OutlineButtonContent icon="printer-outline" label="Print Test Page" /></TouchableOpacity>


                </View>
                <Diagnostics settings={hardwareData}/>

                <TouchableOpacity
                  style={styles.updateButton}
                  onPress={saveHardwareSettings}
                >
                  <SaveButtonContent />
                </TouchableOpacity>
              </ScrollView>
            </KeyboardAvoidingView>
          )}

          {selectedMenu === 'billing' && (
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
              <View style={{ flex: 1 }}>
                <ScrollView
                  style={{ flex: 1 }}
                  contentContainerStyle={{
                    flexGrow: 1,
                    paddingBottom: rV(8),
                    paddingRight: rS(16),
                  }}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled={true}
                >
                  <Text style={[styles.sectionTitle, { marginBottom: rV(8) }]}>BILLING / TAX</Text>

                  {/* ── Bill Identity ─────────────────────────── */}
                  <BillingSectionHeading
                    icon="receipt"
                    color='var(--module-link)'
                    title="Bill Identity"
                  />

                  <View style={styles.billingRow}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.label}>Bill Prefix</Text>
                      <SettingInput
                        icon="receipt"
                        placeholder="BILL"
                        placeholderTextColor='var(--muted-color)'
                        value={billingData.billPrefix}
                        onChangeText={v => updateBillingField('billPrefix', v)}
                      />
                    </View>

                    <View style={[styles.inputGroup, { flex: 1.4 }]}>
                      <Text style={styles.label}>Bill Caption</Text>
                      <SettingInput
                        icon="text"
                        placeholder="Thank You"
                        placeholderTextColor='var(--muted-color)'
                        value={billingData.billCaption}
                        onChangeText={v => updateBillingField('billCaption', v)}
                      />
                    </View>

                    <View style={[styles.inputGroup, { flex: 0.7 }]}>
                      <Text style={styles.label}>Refund Days</Text>
                      <SettingInput
                        icon="calendar-clock"
                        placeholder="7"
                        placeholderTextColor='var(--muted-color)'
                        keyboardType="numeric"
                        value={String(billingData.refundDays)}
                        onChangeText={v => updateBillingField('refundDays', v)}
                      />
                    </View>
                  </View>

                  {/* ── Payment & Format ──────────────────────── */}
                  <BillingSectionHeading
                    icon="credit-card-outline"
                    color='var(--module-link)'
                    title="Payment & Format"
                  />

                  <View style={styles.billingRow}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.label}>Default Payment Mode</Text>
                      <SettingDropdown
                        icon="cash"
                        containerStyle={styles.billingDropdownContainer}
                        data={paymentModeData}
                        labelField="label"
                        valueField="value"
                        placeholder="COD"
                        value={effectivePaymentModeId}
                        onChange={item => updateBillingField('paymentModeId', item.value)}
                        placeholderStyle={styles.placeholderStyle}
                        selectedTextStyle={styles.selectedTextStyle}
                        itemTextStyle={styles.itemTextStyle}
                        iconColor='var(--text-color)'
                      />
                    </View>

                    <View style={[styles.inputGroup, { flex: 1.2 }]}>
                      <Text style={styles.label}>Bill Format</Text>
                      <Pressable
                        onPress={() => navigation.navigate('BillFormats')}
                        style={({ pressed }) => [
                          styles.billFormatCard,
                          pressed && styles.billFormatCardPressed,
                        ]}
                      >
                        <View style={styles.billFormatIconWrap}>
                          <BillFormatIcon color='var(--module-link)' />
                        </View>

                        <View style={styles.billFormatTextWrap}>
                          {billingData.billFormatNumber ? (
                            <Text style={styles.billFormatTitle} numberOfLines={1}>
                              {BILL_FORMAT_LABELS[billingData.billFormatNumber] ||
                                'Selected Format'}
                            </Text>
                          ) : (
                            <Text style={styles.billFormatTitleEmpty} numberOfLines={1}>
                              Choose format
                            </Text>
                          )}
                        </View>

                        <View style={styles.billFormatChevronWrap}>
                          <Text style={styles.billFormatChevron}>›</Text>
                        </View>
                      </Pressable>
                    </View>
                  </View>

                  {/* ── Bill Notes ─────────────────────────────── */}
                  <BillingSectionHeading
                    icon="note-text-outline"
                    color='var(--module-success)'
                    title="Bill Notes"
                    right={
                      <TouchableOpacity onPress={handleAddNote} style={styles.addBtn}>
                        <PlusIcon />
                        <Text style={styles.addBtnText}> Add Note</Text>
                      </TouchableOpacity>
                    }
                  />

                  {billingData.descriptions.length === 0 ? (
                    <View style={styles.emptyNotesBox}>
                      <Text style={styles.emptyNotesText}>
                        No bill notes yet. Tap "Add Note" to add a footer message.
                      </Text>
                    </View>
                  ) : (
                    billingData.descriptions.map((item, index) => (
                      <View key={index} style={styles.noteRow}>
                        <View style={styles.noteIndexBadge}>
                          <Text style={styles.noteIndexText}>{index + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <SettingInput
                            icon="note-text-outline"
                            placeholder="e.g. Thank you, visit again!"
                            placeholderTextColor='var(--muted-color)'
                            value={item.description}
                            onChangeText={text => handleNoteChange(text, index)}
                          />
                        </View>
                        <TouchableOpacity
                          onPress={() => handleRemoveNote(index)}
                          style={styles.deleteBtn}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <DeleteIcon />
                        </TouchableOpacity>
                      </View>
                    ))
                  )}

                  {/* ── Behaviour Toggles ──────────────────────── */}
                  <BillingSectionHeading
                    icon="cog-outline"
                    color='var(--module-warning)'
                    title="Behaviour"
                  />

                  <View style={styles.toggleGrid}>
                    {[
                      { label: 'Show company logo on bills', key: 'companyLogoOnBills' },
                      // { label: 'Confirm before printing bill', key: 'confirmationToPrintBill' },
                      { label: 'Ask for salesman code', key: 'askSalesmanCode' },
                      { label: 'Enable happy hours', key: 'happyHours' },
                      { label: 'Ask quantity when adding item', key: 'askQtyWhileAddingItems' },
                      // { label: 'Print token by category', key: 'printTokenCategoryWise' },
                      // { label: 'Enable split summary', key: 'enableSplitSummary' },
                      { label: 'Reset bill no. after day close', key: 'resetBillNoAfterDayClose' },
                      { label: 'Show QR code on bill', key: 'qrCodeInBill' },
                      { label: 'Exclusive GST billing', key: 'exclusiveGstBilling' },
                      { label: 'Allow negative inventory', key: 'allowNegativeInventory' },
                    ].map(item => (
                      <TouchableOpacity
                        key={item.key}
                        activeOpacity={0.85}
                        onPress={() => toggleBillingSwitch(item.key)}
                        style={styles.toggleCard}
                      >
                        <Text style={styles.toggleLabel}>{item.label}</Text>
                        <View
                          style={[
                            styles.switchOuter,
                            billingData[item.key] === 1 && styles.switchActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.switchInner,
                              billingData[item.key] === 1
                                ? { alignSelf: 'flex-end' }
                                : { alignSelf: 'flex-start' },
                            ]}
                          />
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                {/* ── Pinned footer ───────────────────────────────────── */}
                <View style={styles.billingFooter}>
                  <Text style={styles.footerHint}>
                    {billingDirty
                      ? 'You have unsaved changes.'
                      : 'Changes apply to all new bills.'}
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.updateButton,
                      { marginTop: 0, flexDirection: 'row', alignItems: 'center' },
                      (!billingDirty || loading) && { opacity: 0.5 },
                    ]}
                    onPress={saveBillingSettings}
                    disabled={!billingDirty || loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <SaveButtonContent />
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </KeyboardAvoidingView>
          )}

          {selectedMenu === 'billColumns' && (
            <View style={{ flex: 1 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: rV(15),
                }}>
                <Text
                  style={{
                    color: 'var(--module-link)',
                    fontSize: 16,
                    fontFamily: Fonts.FigtreeSemiBold,
                    textDecorationLine: "underline"
                  }}>
                  BILL COLUMNS DISPLAY
                </Text>

                <TouchableOpacity
                  style={styles.defaultKeyTouchable}
                  onPress={setDefaultBillCols}>
                  <Text style={styles.defaultKeyText}>
                    Default Bill Cols
                  </Text>
                </TouchableOpacity>
              </View>
              {loading ? (
                <ActivityIndicator
                  size="small"
                  color='var(--module-link)'
                  style={{ marginTop: rV(40) }}
                />
              ) : (
                <FlatList
                  data={billColumns}
                  contentContainerStyle={{ paddingRight: rS(12), paddingBottom: rV(12) }}
                  numColumns={4}
                  keyExtractor={item => item.billColId.toString()}
                  columnWrapperStyle={{
                    justifyContent: 'space-between',
                    marginBottom: rV(10),
                  }}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => onToggleBillColumn(item.billColId)}
                      style={styles.billColumnItem}>
                      <View style={[styles.checkbox]}>
                        {item.appStatus === 1 ? (
                          <CheckIcon />
                        ) : (
                          <UnCheckIcon />
                        )}
                      </View>

                      <Text style={styles.billColumnText}>
                        {item.colName}
                      </Text>
                    </TouchableOpacity>
                  )}
                  ListFooterComponent={
                    <TouchableOpacity
                      style={styles.updateButton}
                      onPress={saveBillColumns}
                      disabled={loading}>
                      <SaveButtonContent />
                    </TouchableOpacity>
                  }
                />
              )}
            </View>
          )}
          {selectedMenu === 'billingView' && (
            <ScrollView
              contentContainerStyle={{
                paddingBottom: rV(20),
                paddingRight: rS(12),
              }}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.sectionTitle}>BILLING ITEM LAYOUT</Text>
              <Text style={styles.billingViewDescription}>
                Choose how products appear in the Billing screen. Your choice is saved
                on this device.
              </Text>

              <View style={styles.billingViewSettingsOptions}>
                {[
                  {
                    key: 'table',
                    title: 'Table view',
                    description: 'Show bill items in the current column layout.',
                    icon: 'table',
                  },
                  {
                    key: 'grid',
                    title: 'Grid view',
                    description: 'Show bill items as cards, matching the reference layout.',
                    icon: 'view-grid-outline',
                  },
                ].map(option => {
                  const isSelected = billingViewMode === option.key;
                  return (
                    <TouchableOpacity
                      key={option.key}
                      activeOpacity={0.85}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => updateBillingViewMode(option.key)}
                      style={[
                        styles.billingViewSettingsOption,
                        isSelected && styles.billingViewSettingsOptionSelected,
                      ]}
                    >
                      <View
                        style={[
                          styles.billingViewSettingsIcon,
                          isSelected && styles.billingViewSettingsIconSelected,
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={option.icon}
                          size={22}
                          color={isSelected ? 'var(--module-link)' : 'var(--module-link)'}
                        />
                      </View>

                      <View style={styles.billingViewSettingsText}>
                        <Text
                          style={[
                            styles.billingViewSettingsTitle,
                            isSelected && styles.billingViewSettingsTitleSelected,
                          ]}
                        >
                          {option.title}
                        </Text>
                        <Text style={styles.billingViewSettingsDescription}>
                          {option.description}
                        </Text>
                      </View>

                      <MaterialCommunityIcons
                        name={isSelected ? 'radiobox-marked' : 'radiobox-blank'}
                        size={20}
                        color={isSelected ? 'var(--module-link)' : 'var(--muted-color)'}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
          {selectedMenu === 'keyMapping' && (
            <View style={{ flex: 1 }}>
              <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              >
                <FlatList
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingBottom: rV(20), paddingRight: rS(12) }}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled={true}
                  data={keyMappings}
                  numColumns={3}
                  keyExtractor={item => item.keyMappingId.toString()}
                  columnWrapperStyle={{
                    justifyContent: 'space-between',
                    marginBottom: rV(10),
                  }}
                  ListHeaderComponent={
                    <View style={styles.keyMappingHeader}>
                      <Text style={styles.keyMappingHeading}>KEY MAPPING</Text>
                      <TouchableOpacity
                        style={styles.defaultKeyTouchable}
                        onPress={setDefaultKeys}
                      >
                        <Text style={styles.defaultKeyText}>Default Keys</Text>
                      </TouchableOpacity>
                    </View>
                  }
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => setSelectedCard(item)}
                      style={[
                        styles.keyCard,
                        selectedCard?.keyMappingId === item.keyMappingId &&
                        styles.activeKeyCard,
                      ]}
                    >
                      <Text style={styles.keyTitle}>{item.keyName}</Text>
                      <View style={styles.keyInput}>
                        <Text style={styles.keyText}>{item.shortKey || 'Select'}</Text>
                      </View>
                    </TouchableOpacity>
                  )}
                  ListFooterComponent={
                    <View>
                      {selectedCard ? (
                        <View style={styles.shortcutContainer}>
                          <Text style={styles.shortcutTitle}>
                            Select Shortcut for "{selectedCard.keyName}"
                          </Text>
                          <View style={styles.shortcutGrid}>
                            {SHORTCUT_KEYS.map(item => {
                              const isSelected = keyMappings.find(
                                x => x.keyMappingId === selectedCard.keyMappingId,
                              )?.shortKey === item;
                              return (
                                <TouchableOpacity
                                  key={item}
                                  style={[
                                    styles.shortcutButton,
                                    item === 'CLEAR' && styles.clearButton,
                                    isSelected && styles.selectedShortcut,
                                  ]}
                                  onPress={() => {
                                    onChangeShortKey(
                                      selectedCard.keyMappingId,
                                      item === 'CLEAR' ? '' : item,
                                    );
                                    setSelectedCard(null);
                                  }}
                                >
                                  <Text
                                    style={[
                                      styles.shortcutText,
                                      item === 'CLEAR' && styles.clearButtonText,
                                      isSelected && styles.selectedShortcutText,
                                    ]}
                                  >
                                    {item}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}
                      {errorMessage ? (
                        <Text style={styles.errorText}>{errorMessage}</Text>
                      ) : null}
                      <TouchableOpacity
                        style={styles.updateButton}
                        onPress={saveKeyMappings}
                      >
                        <SaveButtonContent />
                      </TouchableOpacity>
                    </View>
                  }
                />
              </KeyboardAvoidingView>
            </View>
          )}

          {selectedMenu === 'hotKeys' && (
            <View style={{ flex: 1 }}>
              <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              >
                <FlatList
                  style={styles.hotKeysList}
                  contentContainerStyle={{ paddingBottom: rV(20), paddingRight: rS(12) }}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled={true}
                  data={loading ? [] : hotKeyList}
                  keyExtractor={item => item.id.toString()}
                  renderItem={renderItem}
                  ListHeaderComponent={
                    <View>
                      <View style={styles.hotKeysHeadingRow}>
                        <Text style={styles.hotKeysHeading}>HOT KEYS</Text>
                        <TouchableOpacity
                          style={styles.addHotKeyTouchable}
                          onPress={() => navigation.navigate('AddNewHotKeyScreen')}
                        >
                          <PlusIcon />
                          <Text style={styles.addHotKeyText}>Add Hot Key</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.filterMainContainer}>
                        <View style={styles.leftFilterContainer}>
                          <TextInput
                            style={styles.searchInput}
                            placeholder="Search by Item Code/Name/key"
                            placeholderTextColor='var(--muted-color)'
                            value={searchText}
                            onChangeText={setSearchText}
                          />
                          <SettingDropdown
                            icon="filter-variant"
                            wrapperStyle={styles.hotkeyDropdownWrap}
                            data={statusData}
                            labelField="label"
                            valueField="value"
                            placeholder="Status"
                            value={status}
                            onChange={item => setStatus(item.value)}
                            placeholderStyle={styles.placeholderStyle}
                            selectedTextStyle={styles.selectedTextStyle}
                            itemTextStyle={styles.itemTextStyle}
                            iconColor='var(--text-color)'
                          />
                          <TouchableOpacity
                            style={styles.searchButton}
                            onPress={getHotKeys}
                          >
                            <SearchIcon />
                          </TouchableOpacity>
                        </View>
                        <MasterExportButton data={hotKeyList} title="Hot Keys" />
                      </View>
                      <View style={styles.tableHeader}>
                        <Text style={[styles.headerText, { width: '15%' }]}>S.No</Text>
                        <Text style={[styles.headerText, { width: '20%' }]}>Product Code</Text>
                        <Text style={[styles.headerText, { width: '20%' }]}>Varinat Name</Text>
                        <Text style={[styles.headerText, { width: '17%' }]}>Key</Text>
                        <Text style={[styles.headerText, { width: '15%' }]}>Status</Text>
                        <Text style={[styles.headerText, { width: '15%' }]}>Actions</Text>
                      </View>
                    </View>
                  }
                  ListEmptyComponent={
                    loading ? (
                      <ActivityIndicator size="large" color='var(--module-link)' style={{ marginVertical: 20 }} />
                    ) : (
                      <Text style={styles.emptyText}>No Host Keys Found</Text>
                    )
                  }
                  ListFooterComponent={
                    <View style={styles.paginationSection}>{renderPagination()}</View>
                  }
                />
              </KeyboardAvoidingView>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'var(--dropdown-bg)',
  },

  subContainer: {
    flex: 1,
    backgroundColor: 'var(--module-field)',
    paddingHorizontal: rS(12),
    paddingBottom: rV(10),
    borderTopColor: 'var(--border-color)',
    borderTopWidth: 1,
    flexDirection: 'row'
  },

  sidebar: {
    flex: 0.25,
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 10,
    marginTop: rV(10),
    marginRight: rS(12),
    minHeight: 0,
  },

  menuScrollView: {
    flex: 1,
    minHeight: 0,
  },

  menuScrollContent: {
    paddingBottom: rV(10),
  },

  contentContainer: {
    flex: 0.75,
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 10,
    marginTop: rV(10),
    paddingVertical: rV(16),
    paddingHorizontal: rS(10),
    minHeight: 0,
    overflow: 'hidden',
  },

  settingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    width: '100%',
    paddingVertical: rV(7),
    justifyContent: 'center',
  },

  settingTitle: {
    color: 'var(--muted-color)',
    marginLeft: rS(6),
    fontSize: 15,
    textAlign: 'center',
    fontFamily: Fonts.FigtreeMedium,
    textTransform: 'uppercase',
  },

  divider: {
    borderBottomWidth: 1,
    borderBottomColor: 'var(--blue)',
  },

  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(8),
    marginHorizontal: rS(8),
    marginTop: rV(12),
    paddingVertical: rV(7),
    paddingHorizontal: rS(8),
    borderRadius: 10,
  },

  activeMenu: {
    backgroundColor: 'var(--module-selected)',
  },

  menuText: {
    flex: 1,
    color: 'var(--text-color)',
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
  },

  activeMenuText: { color:'var(--module-link)',fontWeight:'600',
    fontFamily: Fonts.FigtreeMedium,
  },
  defaultKeyTouchable: {
    borderColor: 'var(--blue)',
    borderWidth: 1,
    borderRadius: 8,
    height: rV(27),
    alignSelf: 'center',
    paddingHorizontal: rS(8),
    justifyContent: 'center',
    alignItems: 'center',
  },

  defaultKeyText: {
    fontSize: 14,
    fontFamily: Fonts.FigtreeMedium,
    textAlign: 'center',
    color: 'var(--module-link)',
  },
  keyCard: {
    width: '31%',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 8,
    paddingHorizontal: rS(8),
    paddingVertical: rV(6),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  activeKeyCard: {
    borderColor: 'var(--blue)',
    borderWidth: 1,
  },

  keyTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
  },

  keyInput: {
    width: 95,
    height: rV(20),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  keyMappingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rS(6),
  },
  keyMappingHeading: {
    color: 'var(--module-link)',
    fontSize: 16,
    fontFamily: Fonts.FigtreeSemiBold,
    textDecorationLine: "underline"
  },
  errorText: {
    color: 'red',
    fontSize: 14,
    marginTop: rV(4),
    fontFamily: Fonts.FigtreeRegular,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center'
  },
  updateButton: {
    alignSelf: 'flex-end',
    marginTop: rV(15),
    backgroundColor: 'var(--blue)',
    borderRadius: 6,
    paddingHorizontal: rS(14),
    height: rV(28),
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rS(5),
  },

  updateText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.FigtreeMedium,
  },
  addHotKeyTouchable: {
    flexDirection: 'row',
    borderColor: 'var(--blue)',
    borderWidth: 1,
    borderRadius: 8,
    height: rV(27),
    alignItems: 'center',
    paddingHorizontal: rS(10),
  },

  addHotKeyText: {
    marginLeft: rS(4),
    fontSize: 14,
    fontFamily: Fonts.FigtreeMedium,
    color: 'var(--module-link)',
  },

  keyText: {
    textAlign: 'center',
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14
  },

  filterMainContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: rV(10),
  },
  tableContainer: {
    marginTop: rV(14),
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 8,
    overflow: 'hidden',
    flex: 1,
  },
  hotKeysList: {
    flex: 1,
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  hotKeysHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hotKeysHeading: {
    color: 'var(--module-link)',
    fontSize: 16,
    textDecorationLine: "underline",
    fontFamily: Fonts.FigtreeSemiBold,
  },

  tableHeader: {
    flexDirection: 'row',
    backgroundColor: 'var(--module-field)',
    paddingVertical: rV(8),
    paddingHorizontal: rS(10),
    alignItems: 'center',
    marginTop: rV(5)
  },

  headerText: {
    fontSize: 14,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    textAlign: 'center',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: rV(30),
    color: 'var(--muted-color)',
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
  },
  leftFilterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  searchInput: {
    height: rV(27),
    backgroundColor: 'var(--module-field)',
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    width: rS(155),
    borderRadius: 6,
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
    paddingHorizontal: rS(10),
  },

  hotkeyDropdownWrap: {
    width: rS(82),
    marginLeft: rS(6),
  },

  placeholderStyle: {
    fontSize: 14,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
  },

  selectedTextStyle: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  itemTextStyle: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },

  searchButton: {
    width: rS(28),
    height: rV(27),
    backgroundColor: 'var(--blue)',
    borderRadius: 6,
    marginLeft: rS(6),
    justifyContent: 'center',
    alignItems: 'center',
  },

  exportContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  exportText: {
    fontSize: 15,
    fontFamily: Fonts.FigtreeMedium,
    color: 'var(--module-link)',
    marginLeft: rS(3),
  },

  shortcutContainer: {
    marginTop: rV(10),
    borderRadius: 10,
    backgroundColor: 'var(--dropdown-bg)',
  },
  shortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  shortcutTitle: {
    fontSize: 15,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeSemiBold,
    marginBottom: rV(6),
  },

  shortcutButton: {
    width: '18%',
    marginHorizontal: '1%',
    marginVertical: 5,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'var(--blue)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  selectedShortcut: {
    backgroundColor: 'var(--blue)',
  },

  shortcutText: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14
  },

  selectedShortcutText: {
    color: '#FFFFFF',
  },
  clearButton: {
    borderColor: 'var(--red)',
    backgroundColor: 'var(--module-field)',
  },

  clearButtonText: {
    color: 'var(--module-danger)',
    fontFamily: Fonts.FigtreeSemiBold,
    fontSize: 14
  },
  billColumnItem: {
    width: '25%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rV(12),
  },

  checkbox: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: rS(8),
  },

  checkboxSelected: {},

  billColumnText: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  sectionTitle: {
    color: 'var(--module-link)',
    fontSize: 16,
    fontFamily: Fonts.FigtreeSemiBold,
    marginBottom: 20,
    textDecorationLine: "underline"
  },
  sessionTimeoutDescription: {
    color: 'var(--text-color)',
    fontSize: 14,
    lineHeight: rV(20),
    fontFamily: Fonts.FigtreeRegular,
    marginBottom: rV(16),
  },
  sessionTimeoutOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rS(8),
  },
  sessionTimeoutOption: {
    minWidth: '18%',
    minHeight: rV(32),
    paddingHorizontal: rS(9),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: rS(7),
    backgroundColor: 'var(--dropdown-bg)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rS(5),
  },
  sessionTimeoutOptionSelected: {
    backgroundColor: 'var(--blue)',
    borderColor: 'var(--blue)',
  },
  sessionTimeoutOptionText: {
    color: 'var(--module-link)',
    fontSize: 13,
    fontFamily: Fonts.FigtreeMedium,
  },
  sessionTimeoutOptionTextSelected: {
    color: '#FFFFFF',
  },
  customTimeoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(8),
    marginTop: rV(12),
  },
  customTimeoutInput: {
    flex: 1,
    minHeight: rV(32),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(7),
    paddingHorizontal: rS(9),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: rS(7),
    backgroundColor: 'var(--module-field)',
  },
  customTimeoutTextInput: {
    flex: 1,
    paddingVertical: 0,
    color: 'var(--text-color)',
    fontSize: 13,
    fontFamily: Fonts.FigtreeRegular,
  },
  customTimeoutButton: {
    minHeight: rV(32),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rS(5),
    paddingHorizontal: rS(11),
    borderWidth: 1,
    borderColor: 'var(--blue)',
    borderRadius: rS(7),
    backgroundColor: 'var(--dropdown-bg)',
  },
  sessionTimeoutNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rS(7),
    marginTop: rV(18),
    padding: rS(10),
    backgroundColor: 'var(--module-field)',
    borderRadius: rS(7),
  },
  sessionTimeoutNoteText: {
    flex: 1,
    color: 'var(--muted-color)',
    fontSize: 12,
    lineHeight: rV(17),
    fontFamily: Fonts.FigtreeRegular,
  },
  sectionSubTitle: {
    color: 'var(--module-link)',
    fontSize: 14,
    fontFamily: Fonts.FigtreeSemiBold,
  },
  sectionHeader: {
    color: 'var(--muted-color)',
    fontSize: 12,
    fontFamily: Fonts.FigtreeSemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: rV(8),
    marginTop: rV(4),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: rV(12),
    marginBottom: rV(8),
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: rV(15),
    alignItems: 'flex-end',
  },
  inputGroup: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    color: 'var(--text-color)',
    marginBottom: rV(5),
    fontFamily: Fonts.FigtreeRegular,
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    height: rV(28),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 6,
    backgroundColor: 'var(--module-field)',
    overflow: 'hidden',
  },
  inputIcon: {
    width: rS(23),
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--blue)',
  },
  inputText: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    paddingHorizontal: rS(7),
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
  },
  settingDropdownContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: rV(28),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 6,
    backgroundColor: 'var(--dropdown-bg)',
    overflow: 'hidden',
  },
  settingDropdownIcon: {
    width: rS(20),
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--blue)',
  },
  settingDropdown: {
    flex: 1,
    height: '100%',
    borderWidth: 0,
    paddingHorizontal: rS(6),
    backgroundColor: 'var(--dropdown-bg)',
  },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: rS(10), marginTop: rV(4) },
  testTitle: { color: 'var(--module-link)', fontSize: 13, fontFamily: Fonts.FigtreeSemiBold, marginRight: rS(8) },
  testButton: { minHeight: rV(26), borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 6, paddingHorizontal: rS(10), paddingVertical: rV(4), backgroundColor: 'var(--dropdown-bg)', justifyContent: 'center', alignItems: 'center' },
  testButtonText: { color: 'var(--module-link)', fontSize: 13, fontFamily: Fonts.FigtreeMedium },
  deviceStatusRow: { flexDirection: 'row', alignItems: 'center', gap: rS(8), marginBottom: rV(12) },
  deviceBadge: { color: 'var(--module-danger)', backgroundColor: 'var(--module-error-bg)', borderRadius: 14, paddingHorizontal: rS(10), paddingVertical: rV(5), fontFamily: Fonts.FigtreeMedium },
  deviceBadgeReady: { color: 'var(--module-success)', backgroundColor: 'var(--module-success-bg)' },
  detectButton: { minHeight: rV(26), borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 6, paddingHorizontal: rS(10), paddingVertical: rV(4), backgroundColor: 'var(--dropdown-bg)', justifyContent: 'center', alignItems: 'center' },
  disabledHardwareField: { opacity: 0.45, backgroundColor: 'var(--module-field)' },
  disabledButton: { opacity: 0.4 },
  dropdownPlaceholder: {
    height: rV(28),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(10),
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    backgroundColor: 'var(--dropdown-bg)',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: 14,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginBottom: rV(10),
  },
  deleteBtn: {
    marginBottom: rV(8),
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchContainer: {
    width: '48%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rV(15),
    paddingRight: rS(15),
  },
  switchLabel: {
    fontSize: 15,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    flex: 1,
  },
  switchOuter: {
    width: 40,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'var(--border-color)',
    padding: 2,
    justifyContent: 'center',
  },
  switchActive: {
    backgroundColor: 'var(--blue)',
  },
  switchInner: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'var(--dropdown-bg)',
  },
  pageButton: {
    width: rS(28),
    height: rV(23),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 4,
    marginHorizontal: rS(1.5),
  },
  activePageButton: {
    backgroundColor: 'var(--blue)',
  },
  pageButtonText: {
    fontSize: 13,
    color: 'var(--text-color)',
  },
  activePageButtonText: {
    color: '#FFF',
  },
  paginationWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButton: {
    paddingHorizontal: rS(10),
    paddingVertical: rV(5),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 4,
    marginHorizontal: rS(1.5),
  },
  navButtonText: {
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeMedium,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rV(10),
    paddingHorizontal: rS(10),
  },

  rowText: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    textAlign: 'center',
  },

  statusContainer: {
    borderRadius: 20,
    paddingVertical: rV(4),
    justifyContent: 'center',
    alignItems: 'center',
    width: rS(37),
  },

  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: Fonts.FigtreeMedium,
  },
  paginationSection: {
    paddingTop: rV(10),
    alignItems: 'center',
    backgroundColor: 'var(--dropdown-bg)',
  },

  // ── Bill Format Card ──
  billFormatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 6,
    backgroundColor: 'var(--dropdown-bg)',
    height: rV(28),
    paddingHorizontal: rS(8),
  },
  billFormatCardPressed: {
    backgroundColor: 'var(--module-field)',
    borderColor: 'var(--border-color)',
  },
  billFormatIconWrap: {
    width: rS(16),
    height: rS(16),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: rS(5),
  },
  billFormatIconText: {
    fontSize: 12,
  },
  billFormatTextWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  billFormatTitle: {
    fontSize: 12,
    fontFamily: Fonts.FigtreeMedium,
    color: 'var(--module-link)',
  },
  billFormatTitleEmpty: {
    fontSize: 12,
    fontFamily: Fonts.FigtreeMedium,
    color: 'var(--module-link)',
  },
  billFormatSubtitle: {
    fontSize: 10,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--muted-color)',
    marginTop: 1,
  },
  billFormatChevronWrap: {
    width: rS(12),
    height: rS(12),
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: rS(2),
  },
  billFormatChevron: {
    fontSize: 18,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeBold,
    lineHeight: 18,
    marginTop: -2,
  },

  // ── Billing panel — compact layout ──
  billingRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: rV(4),
    alignItems: 'flex-end',
  },
  billingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: rV(4),
    marginBottom: rV(4),
  },
  billingDropdownContainer: {
    borderRadius: 6,
  },

  // ── Billing panel — pinned footer ──
  billingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: rV(8),
    paddingHorizontal: rS(4),
    borderTopWidth: 1,
    borderTopColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
  },
  footerHint: {
    color: 'var(--muted-color)',
    fontSize: 12,
    fontFamily: Fonts.FigtreeRegular,
    flex: 1,
    marginRight: rS(12),
  },

  // ── Billing panel — notes ──
  emptyNotesBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--border-color)',
    borderRadius: 6,
    paddingVertical: rV(8),
    paddingHorizontal: rS(10),
    alignItems: 'center',
    backgroundColor: 'var(--module-field)',
    marginBottom: rV(8),
  },
  emptyNotesText: {
    color: 'var(--muted-color)',
    fontSize: 12,
    fontFamily: Fonts.FigtreeRegular,
    textAlign: 'center',
  },
  noteIndexBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'var(--module-field)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rV(6),
  },
  noteIndexText: {
    color: 'var(--module-link)',
    fontSize: 11,
    fontFamily: Fonts.FigtreeSemiBold,
  },

  // ── Billing panel — toggle grid ──
  toggleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rS(6),
  },
  toggleCard: {
    width: '32%',
    minHeight: rV(32),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 6,
    backgroundColor: 'var(--module-field)',
    paddingHorizontal: rS(8),
    paddingVertical: rV(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rS(4),
  },
  toggleLabel: {
    flex: 1,
    fontSize: 11,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    lineHeight: 13,
  },

  // ── Billing section headings (icon + unique accent) ──
  billingSectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: rV(4),
    marginBottom: rV(6),
  },
  billingSectionHeadingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIconWrap: {
    width: rS(16),
    height: rS(16),
    borderRadius: rS(8),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: rS(8),
    overflow: 'hidden',
  },
  billingSectionHeadingText: {
    fontSize: 12,
    fontFamily: Fonts.FigtreeSemiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  billingSectionAccent: {
    width: 18,
    height: 2,
    borderRadius: 1,
    marginLeft: rS(8),
    opacity: 0.6,
  },
  // ── Billing View settings ──
  billingViewDescription: {
    marginTop: rV(2),
    marginBottom: rV(6),
    color: 'var(--muted-color)',
    fontSize: 13,
    lineHeight: rV(18),
    fontFamily: Fonts.FigtreeRegular,
  },
  billingViewSettingsOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rS(5),
  },
  billingViewSettingsOption: {
    flex: 1,
    minWidth: rS(220),
    minHeight: rV(35),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rS(8),
    paddingVertical: rV(4),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 10,
    backgroundColor: 'var(--dropdown-bg)',
  },
  billingViewSettingsOptionSelected: {
    borderColor: 'var(--blue)',
    borderWidth: 1.5,
    backgroundColor: 'var(--module-field)',
  },
  billingViewSettingsIcon: {
    width: rS(26),
    height: rS(26),
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--module-field)',
    marginRight: rS(10),
  },
  billingViewSettingsIconSelected: {
    backgroundColor: 'var(--module-field)',
  },
  billingViewSettingsText: {
    flex: 1,
    marginRight: rS(6),
  },
  billingViewSettingsTitle: {
    color: 'var(--text-color)',
    fontSize: 14,
    fontFamily: Fonts.FigtreeSemiBold,
  },
  billingViewSettingsTitleSelected: {
    color: 'var(--module-link)',
  },
  billingViewSettingsDescription: {
    marginTop: rV(2),
    color: 'var(--module-link)',
    fontSize: 11,
    lineHeight: rV(15),
    fontFamily: Fonts.FigtreeRegular,
  },
});

