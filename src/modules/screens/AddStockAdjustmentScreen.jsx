import { businessToday } from '../../utils/serverClock';
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Modal,
  ActivityIndicator,
  Alert as NativeAlert,
  FlatList,
  BackHandler,
  Keyboard,
} from '../native';
import {  SafeAreaView  } from '../browser'
import {  KeyboardAwareScrollView  } from '../browser'
import { Toast } from '../browser'
import {  useFocusEffect  } from '../browser'
import { useSelector } from 'react-redux';
import { RNPrint } from '../browser'
import { CustomHeader } from '../browser'
import KeyboardTouchable from '../components/KeyboardTouchable';
import { Fonts } from '../browser'
import {  rS, rV  } from '../browser'
import {  Dropdown  } from '../browser'
import { InlineDateField, DateTimePicker } from '../browser'
import { CalenderIcon as CalenderIcon } from '../icons'
import { DeleteIcon as DeleteIcon } from '../icons'
import { PlusIcon as PlusIcon } from '../icons'
import { BarCodeScannerIcon as BarCodeScannerIcon } from '../icons'
import colors from '../constants/colors';
import TransferNote from '../components/TransferNote';
import {  exportToPDF, exportToCSV  } from '../browser'
import { fmtNum, fmtInt } from '../utils/formatNumber';
import { NewSearchIcon as NewSearchIcon } from '../icons'
import LoadingOverlay from '../components/LoadingOverlay';
import { SuccessModal } from '../browser'
import EANVariantPickerModal from '../components/EANVariantPickerModal';
import { BarcodeScannerModal } from '../browser'

import {HelperModule} from '../browser'
import ApiServices from '../../api/apiServices'
import { stockAlert } from '../utils/stockFeedback'

const Alert = {
  alert: (...args) => stockAlert(NativeAlert, ...args),
}

const REASON_DATA = [
  { label: 'Breakage', value: 'Breakage' },
  { label: 'Expiry', value: 'Expiry' },
  { label: 'Damage', value: 'Damage' },
  { label: 'Theft', value: 'Theft' },
  { label: 'Other', value: 'Other' },
];

const STOCK_TYPE_DATA = [
  { label: 'IN', value: 'IN' },
  { label: 'OUT', value: 'OUT' },
];

const AddStockAdjustmentScreen = ({ route, navigation }) => {
  const { getMethod, postMethod } = HelperModule();
  const user = useSelector((state) => state.auth.user);

  const adjustmentId = route?.params?.id ?? null;
  const isEditMode = !!adjustmentId;
  const isViewMode = route?.params?.mode === 'view';
  const [keyboardExtraHeight, setKeyboardExtraHeight] = useState(0);

  // ---------- Header fields ----------
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const [stockType, setStockType] = useState('OUT');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate] = useState(businessToday());

  // ---------- Profile ----------
  const [profile, setProfile] = useState(null);

  // ---------- Bottom "Add Item" fields ----------
  const [itemCode, setItemCode] = useState('');
  const [variantCode, setVariantCode] = useState('');
  const [eanCode, setEanCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [cp, setCp] = useState('');
  const [mrp, setMrp] = useState('');
  const [qty, setQty] = useState('');
  const [productId, setProductId] = useState(null);
  const [variantId, setVariantId] = useState(null);

  // ---------- Product Search Modal ----------
  const [showProductSearchModal, setShowProductSearchModal] = useState(false);
  const [modalSearchText, setModalSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // ---------- EAN Variant Picker Modal ----------
  const [eanPicker, setEanPicker] = useState({
    visible: false,
    items: [],
    ean: '',
  });

  // ---------- Remarks ----------
  const [remarks, setRemarks] = useState('');

  // ---------- Table rows ----------
  const [rows, setRows] = useState([]);

  // ---------- Loading ----------
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [barcodeScannerVisible, setBarcodeScannerVisible] = useState(false);
  const handleBarCodeScan = () => {
    Keyboard.dismiss();
    setBarcodeScannerVisible(true);
  };

  // ---------- Success Modal ----------
  const [successModal, setSuccessModal] = useState({
    visible: false,
    isDraft: false,
    savedId: null,
    message: '',
    adjustmentNumber: '',
  });

  // ---------- Transfer Note Preview Modal ----------
  const [noteModal, setNoteModal] = useState({
    visible: false,
    data: null,
    fromList: false,
  });

  const scrollRef = useRef(null);
  const modalSearchRef = useRef(null);
  const qtyInputRef = useRef(null);
  const externalScannerInputRef = useRef(null);

  const handleInputFocus = () => {
    setKeyboardExtraHeight(200);
  };

  useEffect(() => {
    const keyboardHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        setKeyboardExtraHeight(0);
      },
    );
    return () => {
      keyboardHideListener.remove();
    };
  }, []);

  const handleExternalScannerInput = text => {
    const cleanedCode = text.replace(/[\r\n\s]/g, '');
    setItemCode(cleanedCode);
  };

  const handleExternalScannerSubmit = () => {
    const code = itemCode.trim();
    if (!code) return;
    handleEANSearch(code);
  };

  // ---------- Fetch Profile ----------
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await getMethod(ApiServices.zenxposGetProfile);
        if (res?.success) setProfile(res.data);
      } catch (err) {
        console.log('Profile fetch error:', err?.response?.data || err?.message);
      }
    };
    fetchProfile();
  }, [getMethod]);

  // ---------- Date helpers ----------
  const formatDate = d => {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const convertStringToDate = dateString => {
    if (!dateString) return businessToday();
    const [day, month, year] = dateString.split('-');
    return new Date(year, month - 1, day);
  };

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS !== 'ios') {
      setShowDatePicker(false);
      if (event?.type === 'set' && selectedDate) {
        setDate(formatDate(selectedDate));
      }
    } else {
      if (selectedDate) setTempDate(selectedDate);
    }
  };

  // ---------- Reset ----------
  const resetForm = useCallback(() => {
    setReason('');
    setDate(formatDate(businessToday()));
    setStockType('OUT');
    setRemarks('');
    setItemCode('');
    setVariantCode('');
    setEanCode('');
    setItemName('');
    setCp('');
    setMrp('');
    setQty('');
    setProductId(null);
    setVariantId(null);
    setModalSearchText('');
    setSearchResults([]);
    setShowProductSearchModal(false);
    setRows([]);
    setDeletingId(null);
    setEanPicker({ visible: false, items: [], ean: '' });
  }, []);

  // ---------- API: get by id ----------
  const fetchAdjustmentById = useCallback(async id => {
    try {
      setLoading(true);
      const res = await postMethod(ApiServices.zenxposGetStockAdjustmentById, {
        stockAdjustmentId: Number(id),
      });
      if (res?.success && res.data) {
        const d = res.data;
        setReason(d.reason ?? '');
        setDate(d.stockAdjustmentDate ?? '');
        setStockType(d.stockType ?? 'OUT');

        const mapped = (d.products || []).map(p => {
          const cost = Number(p.costPrice) || 0;
          const q = Number(p.qty) || 0;
          return {
            id: p.id,
            dbId: p.id,
            lineNum: p.lineNum,
            productId: p.productId,
            variantId: p.variantId,
            itemCode: p.productCode ?? '',
            variantCode: p.packSize ?? '',
            eanCode: p.eanCode ?? '',
            itemName: p.productFullName ?? '',
            costPrice: p.costPrice ?? '0.000',
            mrp: p.mrp ?? '0.000',
            qty: String(p.qty ?? '0'),
            lineReason: p.reason ?? d.reason ?? '',
            totalAmount: (cost * q).toFixed(2),
          };
        });
        setRows(mapped);
      } else {
        Alert.alert('Error', res?.message || 'Failed to load details.');
      }
    } catch (err) {
      console.error('getStockAdjustmentById error:', err);
      Alert.alert('Error', 'Failed to load Stock Adjustment details.');
    } finally {
      setLoading(false);
    }
  }, [postMethod]);

  // ---------- Focus effect ----------
  useFocusEffect(
    useCallback(() => {
      if (isEditMode) {
        fetchAdjustmentById(adjustmentId);
      } else {
        resetForm();
      }
    }, [adjustmentId, fetchAdjustmentById, isEditMode, resetForm]),
  );

  // ---------- Debounced product search ----------
  useEffect(() => {
    if (!showProductSearchModal) return;

    const str = modalSearchText?.trim();

    if (!str || str.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearchLoading(true);
        const res = await postMethod(ApiServices.zenxposSearchProducts, {
          searchStr: str,
        });

        if (res?.success && Array.isArray(res.data)) {
          setSearchResults(res.data);
        } else {
          setSearchResults([]);
        }
      } catch (err) {
        console.error('searchProducts error:', err);
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [modalSearchText, postMethod, showProductSearchModal]);

  // ---------- Open / Close modal ----------
  const openProductSearchModal = () => {
    setModalSearchText(itemCode || '');
    setSearchResults([]);
    setShowProductSearchModal(true);
  };

  const closeProductSearchModal = () => {
    setShowProductSearchModal(false);
    setModalSearchText('');
    setSearchResults([]);
  };

  // ---------- Apply selected variant to Add Item fields ----------
  const applySelectedVariant = useCallback((product) => {
    setItemCode(product.productCode ?? '');
    setVariantCode(product.packSize ?? '');
    setEanCode(product.eanCode ?? '');
    setItemName(product.productFullName ?? '');
    setCp(String(product.costPrice ?? ''));
    setMrp(String(product.mrp ?? ''));
    setProductId(product.productId ?? null);
    setVariantId(product.variantId ?? null);

    setTimeout(() => {
      qtyInputRef.current?.focus();
    }, 300);
  }, []);

  // ---------- EAN Search (multi-variant aware) ----------
  const handleEANSearch = async ean => {
    const code = ean?.trim();
    if (!code) return;

    try {
      setSearchLoading(true);

      const res = await postMethod(ApiServices.zenxposSearchEANCode, {
        searchStr: code,
      });


      if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
        if (res.data.length === 1) {
          applySelectedVariant(res.data[0]);
        } else {
          setEanPicker({
            visible: true,
            items: res.data,
            ean: code,
          });
        }
      } else {
        Toast.show({
          type: 'error',
          text1: 'EAN not found',
          text2: `No product exists for EAN ${code}.`,
          position: 'top',
          visibilityTime: 3000,
        });
        setItemCode('');
      }
    } catch (error) {
      console.log(
        'EAN SEARCH ERROR:',
        error?.response?.data || error?.message,
      );
      const responseData = error?.response?.data;
      const errorText = [responseData?.errors, responseData?.message, responseData?.error]
        .map(value => typeof value === 'string' ? value : JSON.stringify(value || ''))
        .join(' ');
      if (
        Number(error?.response?.status) === 404 ||
        /not found|no product|does not exist|search result limit exceeded/i.test(errorText)
      ) {
        Toast.show({
          type: 'error',
          text1: 'EAN not found',
          text2: `No product exists for EAN ${code}.`,
          position: 'top',
          visibilityTime: 3000,
        });
        setItemCode('');
      } else if (error?.response) {
        Toast.show({
          type: 'error',
          text1: 'Barcode search failed',
          text2: errorText || 'Could not search this barcode. Please try again.',
          position: 'top',
          visibilityTime: 3000,
        });
      }
    } finally {
      setSearchLoading(false);
    }
  };

  // ---------- Select product ----------
  const handleSelectProduct = p => {
    setItemCode(p.productCode ?? '');
    setVariantCode(p.packSize ?? '');
    setEanCode(p.eanCode ?? '');
    setItemName(p.productFullName ?? '');
    setCp(String(p.costPrice ?? ''));
    setMrp(String(p.mrp ?? ''));
    setProductId(p.productId ?? null);
    setVariantId(p.variantId ?? null);
    closeProductSearchModal();
    setTimeout(() => {
      qtyInputRef.current?.focus();
    }, 300);
  };

  // ---------- Inline edit: Qty in a row ----------
  const handleRowQtyChange = (id, value) => {
    const cleaned = value.replace(/[^0-9]/g, '');
    setRows(prev =>
      prev.map(r => {
        if (r.id !== id) return r;
        const cost = Number(r.costPrice) || 0;
        const q = Number(cleaned) || 0;
        return {
          ...r,
          qty: cleaned,
          totalAmount: (cost * q).toFixed(2),
        };
      }),
    );
  };

  // ---------- Add item ----------
  const handleAddItem = () => {
    if (!itemCode.trim() || !itemName.trim()) {
      Alert.alert('Validation', 'Please select a product first.');
      return;
    }
    if (!productId || !variantId) {
      Alert.alert(
        'Validation',
        'Please select a product from the search modal.',
      );
      return;
    }
    if (!qty || !qty.trim()) {
      Alert.alert('Validation', 'Qty is required.');
      return;
    }

    const cost = Number(cp) || 0;
    const q = Number(qty) || 0;

    const newRow = {
      id: Date.now(),
      dbId: 0,
      lineNum: rows.length + 1,
      productId,
      variantId,
      itemCode: itemCode.trim(),
      variantCode: variantCode.trim(),
      eanCode: eanCode.trim(),
      itemName: itemName.trim(),
      costPrice: cp.trim() || '0.00',
      mrp: mrp.trim() || '0.00',
      qty: qty.trim() || '0',
      lineReason: reason || '',
      totalAmount: (cost * q).toFixed(2),
    };

    setRows(prev => {
      const existingIndex = prev.findIndex(row =>
        String(row.productId) === String(productId) &&
        String(row.variantId) === String(variantId)
      );
      if (existingIndex === -1) return [...prev, newRow];

      return prev.map((row, index) => {
        if (index !== existingIndex) return row;
        const combinedQty = (Number(row.qty) || 0) + q;
        const rowCost = Number(row.costPrice) || cost;
        return {
          ...row,
          qty: String(combinedQty),
          lineReason: row.lineReason || newRow.lineReason,
          totalAmount: (rowCost * combinedQty).toFixed(2),
        };
      });
    });

    setItemCode('');
    setVariantCode('');
    setEanCode('');
    setItemName('');
    setCp('');
    setMrp('');
    setProductId(null);
    setVariantId(null);
    setQty('');
    setSearchResults([]);
    setTimeout(() => {
      externalScannerInputRef.current?.focus();
    }, 300);
  };

  // ---------- Delete row ----------
  const handleDeleteRow = id => {
    const row = rows.find(r => r.id === id);
    if (!row) return;

    const isSavedRow = isEditMode && row.dbId && row.dbId > 0;

    if (isSavedRow) {
      Alert.alert(
        'Delete Item',
        `Are you sure you want to delete "${row.itemName}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                setDeletingId(id);
                const payload = {
                  stockAdjustmentId: Number(adjustmentId),
                  stockAdjustmentTranId: Number(row.dbId),
                };
                const res = await postMethod(
                  ApiServices.zenxposDeleteStockAdjustmentProduct,
                  payload,
                );
                if (res?.success) {
                  setRows(prev => prev.filter(r => r.id !== id));
                } else {
                  Alert.alert(
                    'Delete Failed',
                    res?.message || 'Could not delete this item.',
                  );
                }
              } catch (err) {
                console.error('deleteStockAdjustmentProduct error:', err);
                Alert.alert(
                  'Delete Error',
                  err?.response?.data?.message ||
                  err?.message ||
                  'Unknown error',
                );
              } finally {
                setDeletingId(null);
              }
            },
          },
        ],
      );
    } else {
      setRows(prev => prev.filter(r => r.id !== id));
    }
  };

  // ---------- Totals ----------
  const totalItems = rows.length;
  const totalQty = rows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0);
  const totalAmount = rows.reduce(
    (sum, r) => sum + (Number(r.totalAmount) || 0),
    0,
  );

  // ---------- Save handler ----------
  const submitAdjustment = async statusValue => {
    if (isEditMode && !reason?.trim()) {
      Alert.alert(
        'Data Not Loaded',
        'Stock Adjustment details could not be loaded. Please go back and try again.',
      );
      return;
    }
    if (!date) {
      Alert.alert('Validation', 'Date is required.');
      return;
    }
    if (!reason.trim()) {
      Alert.alert('Validation', 'Reason is required.');
      return;
    }
    if (!stockType) {
      Alert.alert('Validation', 'Please select whether stock is moving IN or OUT.');
      return;
    }
    if (rows.length === 0) {
      Alert.alert('Validation', 'Please add at least one item.');
      return;
    }

    const invalid = rows.find(r => !r.productId || !r.variantId);
    if (invalid) {
      Alert.alert(
        'Validation',
        'Some items are missing product/variant info. Please re-select from suggestions.',
      );
      return;
    }
    const qtyInvalid = rows.find(r => {
      const q = Number(r.qty);
      return !Number.isFinite(q) || q <= 0;
    });
    if (qtyInvalid) {
      Alert.alert(
        'Validation',
        'Some items have invalid Qty (must be greater than 0).',
      );
      return;
    }

    try {
      setSaving(true);

      const products = rows.map((r, idx) => {
        const base = {
          lineNum: idx + 1,
          productId: Number(r.productId),
          variantId: Number(r.variantId),
          qty: Number(r.qty) || 0,
          reason: reason.trim(),
        };
        if (isEditMode) {
          return { id: r.dbId ?? 0, ...base };
        }
        return base;
      });

      const payload = {
        stockAdjustmentDate: date,
        stockType,
        reason: reason.trim(),
        status: statusValue,
        products,
      };

      let endpoint = ApiServices.zenxposAddStockAdjustment;
      if (isEditMode) {
        payload.stockAdjustmentId = Number(adjustmentId);
        endpoint = ApiServices.zenxposEditStockAdjustment;
      }

      const res = await postMethod(endpoint, payload);

      if (res?.success) {
        const savedId =
          res?.data?.stockAdjustmentId ??
          res?.data?.id ??
          res?.stockAdjustmentId ??
          adjustmentId;

        const savedNumber =
          res?.data?.stockAdjustmentNumber ??
          res?.stockAdjustmentNumber ??
          savedId ??
          '';

        setSuccessModal({
          visible: true,
          isDraft: statusValue !== 1,
          savedId: savedId || null,
          message:
            res?.message ||
            (statusValue === 1
              ? 'Stock Adjustment saved successfully.'
              : 'Saved as draft.'),
          adjustmentNumber: String(savedNumber || ''),
        });
      } else {
        Alert.alert(
          statusValue === 1 ? 'Save Failed' : 'Draft Failed',
          res?.message || 'Something went wrong.',
        );
      }
    } catch (err) {
      console.error('submitAdjustment error:', err);
      Alert.alert(
        statusValue === 1 ? 'Save Error' : 'Draft Error',
        err?.response?.data?.message || err?.message || 'Unknown error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => submitAdjustment(1);
  const handleSaveDraft = () => submitAdjustment(0);

  // ---------- Success modal actions ----------
  const closeSuccessModal = () => {
    setSuccessModal({
      visible: false,
      isDraft: false,
      savedId: null,
      message: '',
      adjustmentNumber: '',
    });
  };

  // ---------- View Transfer Note ----------
  const handleViewTransferNote = () => {
    const { isDraft, adjustmentNumber } = successModal;
    closeSuccessModal();

    const previewData = {
      products: rows.map(r => ({
        ...r,
        totalAmount:
          r.totalAmount ??
          ((Number(r.costPrice) || 0) * (Number(r.qty) || 0)).toFixed(2),
      })),
      date: date,
      reason: reason,
      remarks: remarks,
      adjustmentNumber: adjustmentNumber || '',
      status: isDraft ? 0 : 1,
    };

    setNoteModal({
      visible: true,
      data: previewData,
      fromList: false,
    });
  };

  const closeNoteModal = useCallback(() => {
    const wasFromList = noteModal.fromList;
    setNoteModal({ visible: false, data: null, fromList: false });
    if (!wasFromList) {
      navigation.navigate('StockAdjustmentScreen');
    }
  }, [navigation, noteModal.fromList]);

  // ---------- Hardware back handler ----------
  useEffect(() => {
    const onBackPress = () => {
      if (eanPicker.visible) {
        setEanPicker({ visible: false, items: [], ean: '' });
        return true;
      }
      if (noteModal.visible) {
        closeNoteModal();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [closeNoteModal, eanPicker.visible, noteModal.visible]);

  // ---------- EXPORT META ROWS ----------
  const buildExportMetaRows = () => {
    const data = noteModal.data;
    if (!data) return [];

    const documentDate = data?.date || '';
    const documentId = data?.adjustmentNumber || '';
    const transferToValue = data?.reason || '';

    const statusValue = data?.status;
    const statusText =
      statusValue === 1 ? 'Completed' : statusValue === 0 ? 'Pending' : 'Pending';

    const locationCode = profile?.pincode || profile?.locationCode || '';
    const locationName = profile?.city || profile?.locationName || '';
    const locationAddress = [
      profile?.address,
      profile?.city,
      profile?.pincode ? `${profile.pincode}` : null,
    ]
      .filter(Boolean)
      .join(', ');

    const userId = user?.id || user?.userId || profile?.userId || '';

    return [
      { label: 'Note.No', value: documentId },
      { label: 'Location Code', value: locationCode },
      { label: 'Location Name', value: locationName },
      { label: 'Address', value: locationAddress },
      { label: 'Date', value: documentDate },
      { label: 'Reason', value: transferToValue },
      { label: 'User ID', value: userId },
      { label: 'Status', value: statusText },
      { label: 'Remarks', value: data?.remarks || '' },
    ];
  };

  // ---------- GET EXPORT DATA ----------
  const getExportData = () => {
    const noteItems = noteModal.data?.products || [];
    const headers = [
      'S.No',
      'Product Code',
      'Product Name',
      'Variant Code',
      'EAN Code',
      'MRP',
      'Cost Price',
      'Qty',
      'Amount',
    ];

    const exportRows = noteItems.map((item, index) => ({
      'S.No': index + 1,
      'Product Code': item.itemCode || '',
      'Product Name': item.itemName || '',
      'Variant Code': item.variantCode || '',
      'EAN Code': item.eanCode || '',
      MRP: fmtNum(item.mrp),
      'Cost Price': fmtNum(item.costPrice),
      Qty: fmtInt(item.qty),
      Amount: fmtNum(item.totalAmount),
    }));

    const totalQty = noteItems.reduce((s, i) => s + (Number(i.qty) || 0), 0);
    const totalAmt = noteItems
      .reduce((s, i) => s + (Number(i.totalAmount) || 0), 0)
      .toFixed(2);

    exportRows.push({
      'S.No': '',
      'Product Code': '',
      'Product Name': `ITEMS: ${noteItems.length}`,
      'Variant Code': '',
      'EAN Code': '',
      MRP: '',
      'Cost Price': '',
      Qty: fmtInt(totalQty),
      Amount: `₹${fmtNum(totalAmt)}`,
    });

    return { headers, exportRows };
  };

  // ---------- EXPORT PDF ----------
  const handleNoteExportPDF = async () => {
    const noteItems = noteModal.data?.products || [];
    if (noteItems.length === 0) {
      Alert.alert('No Data', 'There are no items to export.');
      return;
    }
    const { headers, exportRows } = getExportData();
    const fileName = `Note_ADJ_${Date.now()}`;

    await exportToPDF(
      exportRows,
      headers,
      fileName,
      'STOCK ADJUSTMENT NOTE',
      profile?.businessName || user?.businessName || '',
      buildExportMetaRows(),
    );
  };

  // ---------- EXPORT CSV ----------
  const handleNoteExportCSV = async () => {
    const noteItems = noteModal.data?.products || [];
    if (noteItems.length === 0) {
      Alert.alert('No Data', 'There are no items to export.');
      return;
    }
    const { headers, exportRows } = getExportData();
    const fileName = `Note_ADJ_${Date.now()}`;

    await exportToCSV(
      exportRows,
      headers,
      fileName,
      profile?.businessName || user?.businessName || '',
      'STOCK ADJUSTMENT NOTE',
      buildExportMetaRows(),
    );
  };

  // ---------- PRINT ----------
  const handleNotePrint = async () => {
    const noteItems = noteModal.data?.products || [];
    if (noteItems.length === 0) {
      Alert.alert('No Data', 'There are no items to print.');
      return;
    }

    const data = noteModal.data;
    const companyName = profile?.businessName || user?.businessName;
    const fullAddress = [
      profile?.address || user?.address,
      profile?.city || user?.city,
    ]
      .filter(Boolean)
      .join(', ');
    const userMobile = profile?.mobile || user?.mobile;
    const gstNo = profile?.gstNumber;
    const remarksText = data?.remarks || '';

    const metaRows = buildExportMetaRows();
    const metaPairs = [];
    for (let i = 0; i < metaRows.length; i += 2) {
      metaPairs.push([metaRows[i], metaRows[i + 1] || null]);
    }

    const metaTableHtml = metaRows.length
      ? `
      <table class="meta-table">
        <tbody>
          ${metaPairs
        .map(
          ([left, right]) => `
            <tr>
              <td class="meta-label">${left.label}</td>
              <td class="meta-colon">:</td>
              <td class="meta-value">${left.value}</td>
              <td class="meta-label">${right ? right.label : ''}</td>
              <td class="meta-colon">${right ? ':' : ''}</td>
              <td class="meta-value">${right ? right.value : ''}</td>
            </tr>
          `,
        )
        .join('')}
        </tbody>
      </table>
    `
      : '';

    const totalItems = noteItems.length;
    const totalQty = noteItems.reduce((s, i) => s + (Number(i.qty) || 0), 0);
    const totalAmt = noteItems
      .reduce((s, i) => s + (Number(i.totalAmount) || 0), 0)
      .toFixed(2);

    const tableHeaders = `<th>S.No</th><th>Product Code</th><th>Product Name</th><th>Variant Code</th><th>EAN Code</th><th class="text-right">MRP</th><th class="text-right">Cost Price</th><th class="text-center">Qty</th><th class="text-right">Amount</th>`;

    const tableRows = noteItems
      .map(
        (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.itemCode || ''}</td>
        <td>${item.itemName || ''}</td>
        <td>${item.variantCode || ''}</td>
        <td>${item.eanCode || ''}</td>
        <td class="text-right">${fmtNum(item.mrp)}</td>
        <td class="text-right">${fmtNum(item.costPrice)}</td>
        <td class="text-center">${fmtInt(item.qty)}</td>
        <td class="text-right">${fmtNum(item.totalAmount)}</td>
      </tr>
    `,
      )
      .join('');

    const totalRow = `<td colspan="5" class="text-right">ITEMS: ${totalItems}</td><td class="text-right"></td><td class="text-right"></td><td class="text-center">${fmtInt(totalQty)}</td><td class="text-right">₹${fmtNum(totalAmt)}</td>`;

    const htmlContent = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; color: #000; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { margin: 0; font-size: 22px; }
          .header p { margin: 2px 0; font-size: 12px; }
          .header .gst { font-weight: bold; font-size: 13px; margin-top: 5px; }
          .thick-divider { border-bottom: 2px solid #000; margin: 10px 0; }
          .thin-divider { border-bottom: 1px solid #000; margin: 8px 0; }
          .note-title { text-align: center; font-weight: bold; font-size: 14px; margin: 5px 0; }
          .meta-table { width: 100%; border-collapse: collapse; margin: 15px 0 20px 0; border: 1px solid #ddd; background: #F7F9FC; }
          .meta-table td { padding: 5px 8px; font-size: 11px; vertical-align: top; border: none; word-break: break-word; }
          .meta-table .meta-label { width: 14%; font-weight: bold; color: #555; }
          .meta-table .meta-colon { width: 2%; color: #555; }
          .meta-table .meta-value { width: 34%; color: #000; }
          .table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          .table th, .table td { border: 1px solid #ddd; padding: 6px; font-size: 11px; text-align: left; }
          .table th { background-color: #F5F5F5; font-weight: bold; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .totals-row { background-color: #F9F9F9; font-weight: bold; }
          .footer { display: flex; justify-content: space-between; margin-top: 40px; font-size: 11px; }
          .footer-right { text-align: right; margin-top: 30px; }
        </style>
      </head>
      <body>
        <div class="header">
          ${companyName ? `<h1>${companyName.toUpperCase()}</h1>` : ''}
          ${fullAddress || userMobile
        ? `<p>${fullAddress || ''}${fullAddress && userMobile ? ' &nbsp;|&nbsp; ' : ''
        }${userMobile ? `Contact: ${userMobile}` : ''}</p>`
        : ''
      }
          ${gstNo ? `<p class="gst">GST.NO: ${gstNo}</p>` : ''}
        </div>
        <div class="thick-divider"></div>
        <div class="note-title">STOCK ADJUSTMENT NOTE</div>
        <div class="thin-divider"></div>
        ${metaTableHtml}
        <table class="table">
          <thead><tr>${tableHeaders}</tr></thead>
          <tbody>
            ${tableRows}
            <tr class="totals-row">${totalRow}</tr>
          </tbody>
        </table>
        <div class="footer">
          <div>${remarksText ? `<p><b>REMARKS</b></p><p>${remarksText}</p>` : ''
      }</div>
          <div class="footer-right">
            ${companyName ? `<p>For: ${companyName}</p>` : ''}
            <br/><br/>
            <p>Authorized Signatory</p>
          </div>
        </div>
      </body>
    </html>
  `;

    try {
      await RNPrint.print({ html: htmlContent });
    } catch (error) {
      console.error('Print Error:', error);
      Alert.alert('Error', 'Could not generate Print view');
    }
  };

  const isSearchTooShort = modalSearchText.trim().length < 3;
  const isSearchEmpty =
    !searchLoading && !isSearchTooShort && searchResults.length === 0;

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title={'Stock Adjustments'} />
      <KeyboardAwareScrollView
        ref={scrollRef}
        style={styles.subContainer}
        contentContainerStyle={styles.subContainerContent}
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={keyboardExtraHeight}
        extraHeight={keyboardExtraHeight}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
        enableResetScrollToCoords={false}
        scrollEnabled={keyboardExtraHeight > 0}
      >
        {/* ---------------- Header Row ---------------- */}
        <View style={styles.headerRow}>
          <View style={styles.headerrow_new}>
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>
                Reason <Text style={styles.required}>*</Text>
              </Text>
              <Dropdown
                style={styles.dropdown}
                data={REASON_DATA}
                labelField="label"
                valueField="value"
                placeholder="Select Reason"
                value={reason}
                onChange={item => setReason(item.value)}
                placeholderStyle={styles.placeholderStyle}
                selectedTextStyle={styles.selectedTextStyle}
                itemTextStyle={styles.itemTextStyle}
                iconColor='var(--text-color)'
                disable={isViewMode}
              />
            </View>

            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>
                Date <Text style={styles.required}>*</Text>
              </Text>
              <InlineDateField value={date} onChange={setDate} disabled={isViewMode} />
            </View>

            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Stock Type</Text>
              <Dropdown
                style={styles.dropdown}
                data={STOCK_TYPE_DATA}
                labelField="label"
                valueField="value"
                placeholder="Select"
                value={stockType}
                onChange={item => setStockType(item.value)}
                placeholderStyle={styles.placeholderStyle}
                selectedTextStyle={styles.selectedTextStyle}
                itemTextStyle={styles.itemTextStyle}
                iconColor='var(--text-color)'
                disable={isViewMode}
              />
            </View>
          </View>

          <View style={styles.fieldWrap}>
            <TouchableOpacity
              style={styles.manageButton}
              onPress={() => navigation.navigate('StockAdjustmentScreen')}
            >
              <Text style={styles.manageButtonText}>
                {isEditMode ? 'Back to List' : 'Manage Stock Adjustments'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ---------------- Table ---------------- */}
        <View style={styles.tableContainer}>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerText, { width: '4%' }]}>#</Text>
            <Text style={[styles.headerText, { width: '10%' }]}>P Code</Text>
            <Text style={[styles.headerText, { width: '16%' }]}>Product Name</Text>
            <Text style={[styles.headerText, { width: '9%' }]}>Variant</Text>
            <Text style={[styles.headerText, { width: '11%' }]}>EAN Code</Text>
            <Text style={[styles.headerText, { width: '10%' }]}>Cost Price</Text>
            <Text style={[styles.headerText, { width: '10%' }]}>MRP</Text>
            <Text style={[styles.headerText, { width: '11%' }]}>Qty</Text>
            <Text style={[styles.headerText, { width: '12%' }]}>Amount</Text>
            <Text style={[styles.headerText, { width: '7%' }]}>Action</Text>
          </View>

          <ScrollView
            style={styles.tableBody}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}
          >
            {rows.map((item, index) => (
              <View key={item.id} style={styles.tableRow}>
                <Text style={[styles.rowText, { width: '4%' }]}>{index + 1}</Text>
                <Text style={[styles.rowText, { width: '10%' }]}>{item.itemCode}</Text>
                <Text style={[styles.rowText, { width: '16%' }]} numberOfLines={1}>
                  {item.itemName}
                </Text>
                <Text style={[styles.rowText, { width: '9%' }]}>{item.variantCode}</Text>
                <Text style={[styles.rowText, { width: '11%' }]}>{item.eanCode}</Text>
                <Text style={[styles.rowText, { width: '10%' }]}>
                  ₹{fmtNum(item.costPrice)}
                </Text>
                <Text style={[styles.rowText, { width: '10%' }]}>
                  ₹{fmtNum(item.mrp)}
                </Text>

                <View style={{ width: '11%', paddingHorizontal: rS(2) }}>
                  {isViewMode ? (
                    <Text style={styles.rowText}>{fmtInt(item.qty)}</Text>
                  ) : (
                    <TextInput
                      style={styles.rowInput}
                      value={String(item.qty ?? '')}
                      onChangeText={text => handleRowQtyChange(item.id, text)}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor='var(--muted-color)'
                      selectTextOnFocus
                      textAlign="center"
                    />
                  )}
                </View>

                <Text style={[styles.rowText, { width: '12%' }]}>
                  ₹{fmtNum(item.totalAmount)}
                </Text>
                <View
                  style={{
                    width: '7%',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  {!isViewMode &&
                    (deletingId === item.id ? (
                      <ActivityIndicator size="small" color='var(--module-danger)' />
                    ) : (
                      <TouchableOpacity
                        onPress={() => handleDeleteRow(item.id)}
                        disabled={deletingId !== null}
                      >
                        <DeleteIcon />
                      </TouchableOpacity>
                    ))}
                </View>
              </View>
            ))}

            {rows.length === 0 && (
              <Text style={styles.emptyText}>No Items Added</Text>
            )}
          </ScrollView>
        </View>

        {/* ---------------- Add Item Panel ---------------- */}
        {!isViewMode && (
          <View style={styles.addItemPanel}>
            <View style={styles.addItemHeading}>
              <Text style={styles.addItemTitle}>Add item</Text>
              <Text style={styles.addItemHint}>Scan a barcode or search by product code or name.</Text>
            </View>
            <View style={[styles.addFieldWrap, { width: '20%' }]}>
              <Text style={styles.addFieldLabel}>Product Code/Barcode</Text>
              <View style={styles.barcodeInputWrap}>
                <TextInput
                  ref={externalScannerInputRef}
                  value={itemCode}
                  onChangeText={handleExternalScannerInput}
                  placeholder="Enter Product Code / Name..."
                  placeholderTextColor='var(--muted-color)'
                  style={{
                    flex: 1,
                    fontSize: 13,
                    fontFamily: Fonts.FigtreeRegular,
                    color: 'var(--text-color)',
                  }}
                  onFocus={handleInputFocus}
                  returnKeyType="search"
                  blurOnSubmit={false}
                  onSubmitEditing={handleExternalScannerSubmit}
                  autoCorrect={false}
                  autoCapitalize="none"
                />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={openProductSearchModal}
                    style={{
                      width: rS(20),
                      height: rV(24),
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <NewSearchIcon />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleBarCodeScan}
                    activeOpacity={0.8}
                    style={{
                      width: rS(20),
                      height: rV(24),
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <BarCodeScannerIcon />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={[styles.addFieldWrap, { width: '12%' }]}>
              <Text style={styles.addFieldLabel}>PackSize Name</Text>
              <TextInput
                style={[styles.addInput, styles.readOnlyInput]}
                value={variantCode}
                editable={false}
                placeholder="--"
                placeholderTextColor='var(--muted-color)'
              />
            </View>
            <View style={[styles.addFieldWrap, { width: '18%' }]}>
              <Text style={styles.addFieldLabel}>Product Name</Text>
              <TextInput
                style={[styles.addInput, styles.readOnlyInput]}
                value={itemName}
                editable={false}
                placeholder="--"
                placeholderTextColor='var(--muted-color)'
              />
            </View>
            <View style={[styles.addFieldWrap, { width: '11%' }]}>
              <Text style={styles.addFieldLabel}>EAN Code</Text>
              <TextInput
                style={[styles.addInput, styles.readOnlyInput]}
                value={eanCode}
                editable={false}
                placeholder="--"
                placeholderTextColor='var(--muted-color)'
              />
            </View>
            <View style={[styles.addFieldWrap, { width: '7%' }]}>
              <Text style={styles.addFieldLabel}>Cost Price</Text>
              <TextInput
                style={[styles.addInput, styles.readOnlyInput]}
                value={cp}
                editable={false}
                placeholder="0"
                placeholderTextColor='var(--muted-color)'
                keyboardType="numeric"
              />
            </View>

            <View style={[styles.addFieldWrap, { width: '7%' }]}>
              <Text style={styles.addFieldLabel}>MRP</Text>
              <TextInput
                style={[styles.addInput, styles.readOnlyInput]}
                value={mrp}
                editable={false}
                placeholder="0"
                placeholderTextColor='var(--muted-color)'
                keyboardType="numeric"
              />
            </View>

            <View style={[styles.addFieldWrap, { width: '7%' }]}>
              <Text style={styles.addFieldLabel}>
                Qty <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                ref={qtyInputRef}
                style={styles.addInput}
                value={qty}
                onChangeText={text => setQty(text.replace(/[^0-9]/g, ''))}
                placeholder="0"
                placeholderTextColor='var(--text-color)'
                keyboardType="numeric"
                onFocus={handleInputFocus}
              />
            </View>

            <TouchableOpacity
              style={styles.plusButton}
              onPress={handleAddItem}
            >
              <PlusIcon width={23} height={23} />
              <Text style={styles.addNewCategoryText}>Add</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ---------------- Footer Bar ---------------- */}
        <View style={[styles.footerBar, isViewMode && styles.footerBarViewMode]}>
          <TextInput
            style={styles.remarksInput}
            value={remarks}
            onChangeText={setRemarks}
            placeholder="Remarks"
            placeholderTextColor='var(--muted-color)'
            onFocus={handleInputFocus}
            editable={!isViewMode}
          />

          <View style={styles.totalsWrap}>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>TOTAL ITEMS</Text>
              <Text style={styles.totalValue}>{totalItems}</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>TOTAL QTY</Text>
              <Text style={styles.totalValue}>{fmtInt(totalQty)}</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>TOTAL AMOUNT</Text>
              <Text style={styles.totalValue}>₹{fmtNum(totalAmount)}</Text>
            </View>
          </View>

          {!isViewMode && (
            <View style={styles.save_Draf_save}>
              <KeyboardTouchable
                style={[styles.draftButton, saving && { opacity: 0.6 }]}
                onPress={handleSaveDraft}
                disabled={saving}
              >
                <Text style={styles.draftButtonText}>
                  {saving ? 'Saving...' : 'Save as Draft'}
                </Text>
              </KeyboardTouchable>

              <KeyboardTouchable
                style={[styles.saveButton, saving && { opacity: 0.6 }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color='var(--module-link)' />
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </KeyboardTouchable>
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>

      <LoadingOverlay visible={loading} />

      {/* 🔍 PRODUCT SEARCH MODAL */}
      <Modal
        visible={showProductSearchModal}
        transparent
        animationType="fade"
        onRequestClose={closeProductSearchModal}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={styles.searchModalContent}>
            <View style={styles.searchModalHeader}>
              <Text style={styles.searchModalTitle}>Search Product</Text>
              <TouchableOpacity onPress={closeProductSearchModal} hitSlop={10}>
                <Text style={styles.searchModalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchInputWrap}>
              <TextInput
                ref={modalSearchRef}
                style={styles.searchInputModal}
                value={modalSearchText}
                onChangeText={setModalSearchText}
                placeholder="Search by Product code / name / EAN..."
                placeholderTextColor='var(--muted-color)'
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                autoFocus={true}
              />
              <TouchableOpacity
                onPress={() => modalSearchRef.current?.focus()}
                hitSlop={8}
              >
                <NewSearchIcon />
              </TouchableOpacity>
            </View>

            <View style={styles.searchResultsWrap}>
              {searchLoading && (
                <View style={styles.searchModalLoader}>
                  <ActivityIndicator size="small" color='var(--module-link)' />
                </View>
              )}

              {isSearchEmpty && (
                <Text style={styles.searchModalEmpty}>No products found</Text>
              )}

              {!searchLoading && isSearchTooShort && (
                <Text style={styles.searchModalEmpty}>
                  Type at least 3 characters to search
                </Text>
              )}

              {searchResults.length > 0 && (
                <FlatList
                  data={searchResults}
                  keyExtractor={(item, idx) =>
                    `${item.productId}-${item.variantId}-${idx}`
                  }
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingBottom: rV(10) }}
                  nestedScrollEnabled={true}
                  renderItem={({ item }) => {
                    const isSelected =
                      item.productId === productId &&
                      item.variantId === variantId;
                    return (
                      <TouchableOpacity
                        style={[
                          styles.searchResultItem,
                          isSelected && styles.searchResultItemSelected,
                        ]}
                        onPress={() => handleSelectProduct(item)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.searchResultRow}>
                          <View style={styles.searchResultLeft}>
                            <Text
                              style={[
                                styles.searchResultTitle,
                                isSelected && { color: 'var(--module-link)' },
                              ]}
                              numberOfLines={1}
                            >
                              {item.productFullName} — {item.packSize}
                              {isSelected ? '  ✓' : ''}
                            </Text>
                            <Text
                              style={styles.searchResultSub}
                              numberOfLines={1}
                            >
                              {item.productCode} • EAN: {item.eanCode}
                            </Text>
                          </View>
                          <View style={styles.priceWrap}>
                            <Text style={styles.priceText} numberOfLines={1}>
                              Cost: ₹{item.costPrice}
                            </Text>
                            <Text style={styles.priceText} numberOfLines={1}>
                              MRP: ₹{item.mrp}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  }}
                />
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* ✅ EAN VARIANT PICKER MODAL */}
      <EANVariantPickerModal
        isVisible={eanPicker.visible}
        items={eanPicker.items}
        ean={eanPicker.ean}
        onClose={() => setEanPicker({ visible: false, items: [], ean: '' })}
        onSelect={(selected) => {
          setEanPicker({ visible: false, items: [], ean: '' });
          applySelectedVariant(selected);
        }}
      />

      <BarcodeScannerModal
        visible={barcodeScannerVisible}
        onClose={() => setBarcodeScannerVisible(false)}
        onScanned={code => {
          setItemCode(code);
          handleEANSearch(code);
        }}
      />

      {/* ✅ SuccessModal */}
      <SuccessModal
        visible={successModal.visible}
        isDraft={successModal.isDraft}
        message={successModal.message}
        numberLabel="STOCK ADJUSTMENT NUMBER"
        numberValue={successModal.adjustmentNumber}
        onClose={() => {
          closeSuccessModal();
          navigation.navigate('StockAdjustmentScreen');
        }}
        onViewNote={handleViewTransferNote}
      />

      {/* 📄 STOCK ADJUSTMENT NOTE */}
      <Modal
        visible={noteModal.visible}
        transparent
        animationType="fade"
        onRequestClose={closeNoteModal}
      >
        <View style={styles.noteOverlay}>
          <View style={styles.noteCard}>
            <View style={styles.noteModalHeader}>
              <Text style={styles.noteModalTitle}>Stock Adjustment Note</Text>
              <TouchableOpacity onPress={closeNoteModal} hitSlop={10}>
                <Text style={styles.noteModalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.noteModalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {noteModal.data ? (
                <TransferNote
                  data={noteModal.data}
                  noteType="ADJUSTMENT"
                  profile={profile}
                />
              ) : null}
            </ScrollView>

            <View style={styles.noteModalBottomBar}>
              <TouchableOpacity
                style={styles.noteModalActionBtn}
                onPress={handleNotePrint}
              >
                <Text style={styles.noteModalActionText}>Print</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.noteModalActionBtn}
                onPress={handleNoteExportPDF}
              >
                <Text style={styles.noteModalActionText}>Export PDF</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.noteModalActionBtn}
                onPress={handleNoteExportCSV}
              >
                <Text style={styles.noteModalActionText}>Export CSV</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.noteModalActionBtn,
                  styles.noteModalActionBtnSecondary,
                ]}
                onPress={closeNoteModal}
              >
                <Text
                  style={[
                    styles.noteModalActionText,
                    styles.noteModalActionTextSecondary,
                  ]}
                >
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Android Date Picker */}
      {Platform.OS !== 'ios' && showDatePicker && (
        <DateTimePicker
          value={convertStringToDate(date)}
          mode="date"
          display="default"
          onChange={handleDateChange}
        />
      )}

      {/* iOS Date Picker Modal */}
      <Modal
        visible={Platform.OS === 'ios' && showDatePicker}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setDate(formatDate(tempDate));
                  setShowDatePicker(false);
                }}
              >
                <Text style={styles.modalDone}>Done</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              value={tempDate}
              mode="date"
              display="spinner"
              onChange={handleDateChange}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default AddStockAdjustmentScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'var(--page-bg, var(--dropdown-bg))' },
  subContainer: {
    flex: 1,
    backgroundColor: 'var(--page-bg, var(--module-field))',
  },
  subContainerContent: {
    paddingHorizontal: rS(14),
    paddingBottom: rV(20),
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: rS(8),
    marginTop: rV(3),
    padding: rS(8),
    backgroundColor: 'var(--master-surface, var(--dropdown-bg))',
    borderWidth: 1,
    borderColor: 'var(--master-border, var(--border-color))',
    borderRadius: 12,
    justifyContent: 'space-between',
  },
  headerrow_new: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: rS(8),
    justifyContent: 'space-between',
  },
  fieldWrap: { marginRight: 0, minWidth: rS(140) },
  fieldLabel: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeMedium,
    marginBottom: rV(3),
  },
  required: { color: 'var(--module-danger)' },
  dropdown: {
    height: rV(38),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(10),
    backgroundColor: 'var(--dropdown-bg)',
    width: rS(144),
  },
  dateInput: {
    height: rV(38),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(10),
    backgroundColor: 'var(--module-field)',
    width: rS(144),
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  placeholderStyle: {
    fontSize: 13,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  selectedTextStyle: {
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  itemTextStyle: {
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  manageButton: {
    backgroundColor: 'var(--master-primary, var(--blue))',
    borderRadius: 6,
    height: rV(36),
    paddingHorizontal: rS(16),
    justifyContent: 'center',
    alignItems: 'center',
  },
  manageButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.FigtreeMedium,
    fontWeight: '500',
  },
  tableContainer: {
    flex: 1,
    marginTop: rV(8),
    backgroundColor: 'var(--master-surface, var(--dropdown-bg))',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    minHeight: rV(220),
  },
  tableHeader: {
    flexDirection: 'row',
    minHeight: rV(44),
    backgroundColor: 'var(--master-table-head, var(--module-field))',
    paddingVertical: rV(8),
    paddingHorizontal: rS(12),
    alignItems: 'center',
  },
  headerText: {
    fontSize: 13,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeMedium,
    textAlign: 'center',
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableBody: { flex: 1 },
  tableRow: {
    minHeight: rV(44),
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rV(6),
    paddingHorizontal: rS(12),
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
  },
  rowText: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    textAlign: 'center',
    fontWeight: '500',
  },
  rowInput: {
    height: rV(34),
    minWidth: rS(48),
    borderColor: 'var(--master-border, var(--border-color))',
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: rS(6),
    backgroundColor: 'var(--module-field)',
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeMedium,
    paddingVertical: 0,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: rV(30),
    color: 'var(--muted-color)',
    fontSize: 13,
    fontFamily: Fonts.FigtreeRegular,
  },
  addItemPanel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: rS(6),
    backgroundColor: 'var(--master-surface, var(--dropdown-bg))',
    borderWidth: 1,
    borderColor: 'var(--master-border, var(--border-color))',
    borderRadius: 12,
    paddingVertical: rV(10),
    paddingHorizontal: rS(10),
    marginTop: rV(8),
  },
  addItemHeading: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: rS(8),
    paddingBottom: rV(2),
  },
  addItemTitle: { color: 'var(--text-color)', fontSize: 15, fontFamily: Fonts.FigtreeSemiBold },
  addItemHint: { color: 'var(--muted-color)', fontSize: 12, fontFamily: Fonts.FigtreeRegular },
  addFieldWrap: { marginRight: 0, minWidth: rS(56) },
  addFieldLabel: {
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    fontWeight: '400',
    marginBottom: rV(4),
  },
  addInput: {
    height: rV(38),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(8),
    backgroundColor: 'var(--module-field)',
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  readOnlyInput: {
    backgroundColor: 'var(--module-field)',
    color: 'var(--muted-color)',
    borderColor: 'var(--border-color)',
  },
  locationInput: {
    height: rV(38),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(10),
    backgroundColor: 'var(--module-field)',
    width: rS(100),
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  barcodeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    backgroundColor: 'var(--module-field)',
    paddingHorizontal: rS(2),
    height: rV(38),
  },
  footerBarViewMode: {
    marginTop: rV(18),
    minHeight: rV(42),
    alignItems: 'center',
  },
  plusButton: {
    flexDirection: 'row',
    width: '9%',
    minWidth: rS(72),
    justifyContent: 'center',
    backgroundColor: 'var(--master-primary, var(--blue))',
    borderColor: 'var(--master-primary, var(--blue))',
    borderWidth: 1,
    borderRadius: 8,
    height: rV(36),
    alignItems: 'center',
    paddingHorizontal: rS(5),
  },
  addNewCategoryText: {
    marginLeft: rS(2),
    fontSize: 14,
    fontFamily: Fonts.FigtreeMedium,
    color: '#fff',
  },
  footerBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rS(8),
    backgroundColor: 'var(--master-surface, var(--dropdown-bg))',
    borderWidth: 1,
    borderColor: 'var(--master-border, var(--border-color))',
    borderRadius: 12,
    marginTop: rV(8),
    paddingHorizontal: rS(10),
    paddingVertical: rV(8),
    justifyContent: 'space-between',
  },
  remarksInput: {
    borderWidth: 1,
    borderColor: 'var(--master-border, var(--border-color))',
    borderRadius: 8,
    height: rV(38),
    paddingHorizontal: rS(10),
    width: rS(220),
    color: 'var(--text-color)',
    fontSize: 13,
    fontFamily: Fonts.FigtreeRegular,
  },
  totalsWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rS(14) },
  save_Draf_save: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rS(8) },
  totalItem: { minWidth: rS(96), alignItems: 'center', marginHorizontal: 0, paddingVertical: rV(6), paddingHorizontal: rS(10), borderRadius: 8, backgroundColor: 'var(--module-field)', borderWidth: 1, borderColor: 'var(--master-border, var(--border-color))' },
  totalLabel: {
    color: 'var(--muted-color)',
    fontSize: 10,
    fontFamily: Fonts.FigtreeRegular,
    letterSpacing: 0.5,
  },
  totalValue: {
    color: 'var(--text-color)',
    fontSize: 14,
    fontFamily: Fonts.FigtreeSemiBold,
    marginTop: rV(2),
  },
  draftButton: {
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 8,
    height: rV(36),
    paddingHorizontal: rS(17),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 0,
    paddingHorizontal: rS(14),
    backgroundColor: 'var(--input-bg)',
  },
  draftButtonText: {
    color: 'var(--text-color)',
    fontSize: 13,
    fontFamily: Fonts.FigtreeMedium,
    fontWeight: '500',
  },
  saveButton: {
    backgroundColor: 'var(--master-primary, var(--blue))',
    borderRadius: 8,
    height: rV(38),
    paddingHorizontal: rS(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: Fonts.FigtreeSemiBold,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalContent: { backgroundColor: 'var(--dropdown-bg)', paddingBottom: 30 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
  },
  modalCancel: { color: colors.black, fontFamily: Fonts.FigtreeMedium },
  modalDone: { color: 'var(--module-link)', fontFamily: Fonts.FigtreeSemiBold },
  modalOverlayCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: rS(20),
  },
  searchModalContent: {
    width: '100%',
    maxWidth: 620,
    height: '90%',
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 12,
    overflow: 'hidden',
  },
  searchModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: rS(14),
    paddingVertical: rV(8),
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
    backgroundColor: 'var(--module-field)',
  },
  searchModalTitle: {
    fontSize: 16,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeSemiBold,
  },
  searchModalClose: {
    fontSize: 20,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    paddingHorizontal: rS(4),
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: rS(5),
    paddingHorizontal: rS(10),
    height: rV(25),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 8,
    backgroundColor: 'var(--module-field)',
  },
  searchInputModal: {
    flex: 1,
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    padding: 0,
  },
  searchResultsWrap: { flex: 1, minHeight: rV(160) },
  searchModalLoader: { paddingVertical: rV(16), alignItems: 'center' },
  searchModalEmpty: {
    textAlign: 'center',
    paddingVertical: rV(24),
    paddingHorizontal: rS(16),
    color: 'var(--muted-color)',
    fontSize: 13,
    fontFamily: Fonts.FigtreeRegular,
  },
  searchResultItem: {
    paddingVertical: rV(5),
    paddingHorizontal: rS(10),
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
  },
  searchResultItemSelected: { backgroundColor: 'var(--module-selected)' },
  searchResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchResultLeft: { flex: 1, marginRight: rS(8) },
  priceWrap: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    minWidth: rS(95),
  },
  priceText: {
    fontSize: 11,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    marginTop: 2,
    textAlign: 'right',
  },
  searchResultTitle: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeSemiBold,
  },
  searchResultSub: {
    fontSize: 11,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
    marginTop: 2,
  },
  noteModalHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rS(14),
    backgroundColor: 'var(--dropdown-bg)',
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
    elevation: 1,
  },
  noteModalTitle: {
    fontSize: 15,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeSemiBold,
  },
  noteModalClose: {
    fontSize: 20,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    paddingHorizontal: rS(2),
  },
  noteModalScrollContent: {
    padding: rS(8),
    paddingBottom: rV(20),
    alignItems: 'center',
  },
  noteModalBottomBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 6,
    rowGap: 6,
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 48,
    backgroundColor: 'var(--dropdown-bg)',
    borderTopWidth: 1,
    borderTopColor: 'var(--border-color)',
    paddingHorizontal: rS(10),
    elevation: 5,
  },
  noteModalActionBtn: {
    minHeight: 36,
    paddingHorizontal: rS(12),
    borderRadius: rS(3),
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: rS(6),
    backgroundColor: 'var(--blue)',
  },
  noteModalActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: Fonts.FigtreeSemiBold,
  },
  noteModalActionBtnSecondary: {
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--blue)',
  },
  noteModalActionTextSecondary: { color: 'var(--module-link)' },
  noteOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rS(12),
    paddingVertical: rV(30),
  },
  noteCard: {
    width: '100%',
    maxWidth: 900,
    maxHeight: '100%',
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
});
