import { businessNow } from '../../utils/serverClock';
import { useCallback, useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Platform,
  Modal,
  Alert as NativeAlert,
  ActivityIndicator,
  ScrollView,
} from '../native';
import {  SafeAreaView  } from '../browser'
import { useSelector } from 'react-redux';
import { RNPrint } from '../browser'
import { CustomHeader } from '../browser'
import Pagination from '../components/Pagination';
import { Fonts } from '../browser'
import { PlusIcon as PlusIcon } from '../icons'
import { ExportIcon as ExportIcon } from '../icons'
import { NewDownloadIcon as NewDownloadIcon } from '../icons'
import { SearchIcon as SearchIcon } from '../icons'
import { EditIcon as EditIcon } from '../icons'
import { EyeIcon as EyeIcon } from '../icons'
import { CalenderIcon as CalenderIcon } from '../icons'
import {  rS, rV  } from '../browser'
import {  Dropdown  } from '../browser'
import {  useFocusEffect, useNavigation  } from '../browser'
import { InlineDateField, DateTimePicker } from '../browser'
import colors from '../constants/colors';
import TransferNote from '../components/TransferNote';
import {  exportToCSV, exportToPDF  } from '../browser'
import { fmtNum, fmtInt } from '../utils/formatNumber';
import {HelperModule} from '../browser'
import ApiServices from '../../api/apiServices'
import { stockAlert } from '../utils/stockFeedback'

const Alert = {
  alert: (...args) => stockAlert(NativeAlert, ...args),
}

const PAGE_SIZE = 10;
const EXPORT_HEADERS = ['S.No', 'Type', 'Reason', 'Date', 'User', 'Status'];

export default function StockAdjustmentScreen() {
  const navigation = useNavigation();
  const { getMethod, postMethod } = HelperModule();
  const user = useSelector((state) => state.auth.user);

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [profile, setProfile] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [activeDateField, setActiveDateField] = useState(null);
  const [tempDate, setTempDate] = useState(businessNow());

  const [showExportMenu, setShowExportMenu] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const initialListFetchStarted = useRef(false);
  const filtersRef = useRef({ reason: '', fromDate: '', toDate: '', status: '' });
  filtersRef.current = { reason: searchText?.trim() || '', fromDate: fromDate || '', toDate: toDate || '', status: status || '' };

  // ---------- Transfer Note Modal ----------
  const [noteModal, setNoteModal] = useState({
    visible: false,
    data: null,
    loading: false,
  });

  const statusData = [
    { label: 'Active', value: '1' },
    { label: 'In-Active', value: '0' },
    { label: 'Both', value: '' },
  ];

  // ---------- API ----------
  const fetchAdjustmentList = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      const payload = filtersRef.current;
      const res = await postMethod(ApiServices.zenxposGetStockAdjustmentList, payload);
      if (res?.success && Array.isArray(res.data)) {
        const normalized = res.data.map(item => ({
          id: item.id,
          stockAdjustmentDate: item.stockAdjustmentDate,
          stockType: item.stockType ?? 'OUT',
          reason: item.reason,
          userId: item.userId,
          userName: item.userName,
          status: item.status,
        }));
        setData(normalized);
      } else {
        setData([]);
      }
    } catch (error) {
      console.error('Fetch Stock Adjustment Error:', error);
      Alert.alert(
        'Error',
        error?.response?.data?.message || error?.message ||
          'Failed to load Stock Adjustments list.'
      );
      setData([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [postMethod]);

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

  useFocusEffect(
    useCallback(() => {
      if (initialListFetchStarted.current) return;
      initialListFetchStarted.current = true;
      fetchAdjustmentList();
    }, [fetchAdjustmentList]),
  );

  // ---------- Date helpers ----------
  const formatDate = d => {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const convertStringToDate = dateString => {
    if (!dateString) return businessNow();
    const [day, month, year] = dateString.split('-');
    return new Date(year, month - 1, day);
  };

  const toTimestamp = dateString => {
    if (!dateString) return null;
    const [day, month, year] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).getTime();
  };

  // ---------- Filtering ----------
  const filteredData = useMemo(() => {
    const fromTs = toTimestamp(fromDate);
    const toTs = toTimestamp(toDate);
    const q = searchText.trim().toLowerCase();

    return data.filter(item => {
      const matchSearch = q ? item.reason?.toLowerCase().includes(q) : true;
      const matchStatus = status ? Number(item.status) === Number(status) : true;
      const itemTs = toTimestamp(item.stockAdjustmentDate);
      const matchFromDate = fromTs ? itemTs >= fromTs : true;
      const matchToDate = toTs ? itemTs <= toTs : true;
      return matchSearch && matchStatus && matchFromDate && matchToDate;
    });
  }, [data, searchText, status, fromDate, toDate]);

  // ---------- Pagination ----------
  const lastPage = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE));
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredData.slice(start, start + PAGE_SIZE);
  }, [filteredData, currentPage]);

  useEffect(() => {
    if (currentPage > lastPage) setCurrentPage(1);
  }, [lastPage, currentPage]);

  // ---------- Date picker ----------
  const openDatePicker = field => {
    const current = field === 'from' ? fromDate : toDate;
    setTempDate(convertStringToDate(current));
    setActiveDateField(field);
  };
  const closeDatePicker = () => setActiveDateField(null);

  const applyDate = selectedDate => {
    if (!selectedDate || !activeDateField) return;
    const formatted = formatDate(selectedDate);
    if (activeDateField === 'from') setFromDate(formatted);
    else setToDate(formatted);
    setCurrentPage(1);
  };

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS !== 'ios') {
      closeDatePicker();
      if (event.type === 'set' && selectedDate) applyDate(selectedDate);
    } else {
      if (selectedDate) setTempDate(selectedDate);
    }
  };
  const handleIosDone = () => { applyDate(tempDate); closeDatePicker(); };
  const clearFromDate = () => { setFromDate(''); setCurrentPage(1); };
  const clearToDate = () => { setToDate(''); setCurrentPage(1); };
  const handleSearch = () => { setCurrentPage(1); fetchAdjustmentList(); };

  // ---------- OPEN TRANSFER NOTE MODAL ----------
  const openNoteModal = async item => {
    try {
      setNoteModal({ visible: true, data: null, loading: true });

      const res = await postMethod(ApiServices.zenxposGetStockAdjustmentById, {
        stockAdjustmentId: Number(item.id),
      });

      if (res?.success && res.data) {
        const d = res.data;
        const mapped = {
          adjustmentNumber: String(d.stockAdjustmentId ?? ''),
          date: d.stockAdjustmentDate,
          reason: d.reason,
          remarks: d.remarks,
          status: d.status,
          products: (d.products || []).map(p => {
            const cost = Number(p.costPrice) || 0;
            const q = Number(p.qty) || 0;
            return {
              itemCode: p.productCode ?? '',
              variantCode: p.variantCode ?? '',
              eanCode: p.eanCode ?? '',
              itemName: p.productFullName ?? '',
              costPrice: p.costPrice ?? '0.000',
              mrp: p.mrp ?? '0.000',
              qty: String(q),
              totalAmount: (cost * q).toFixed(2),
            };
          }),
        };
        setNoteModal({ visible: true, data: mapped, loading: false });
      } else {
        setNoteModal({ visible: false, data: null, loading: false });
        Alert.alert('Error', res?.message || 'Failed to load details.');
      }
    } catch (err) {
      console.error('fetchAdjustmentById error:', err);
      setNoteModal({ visible: false, data: null, loading: false });
      Alert.alert('Error', 'Failed to load Stock Adjustment details.');
    }
  };

  const closeNoteModal = () => {
    setNoteModal({ visible: false, data: null, loading: false });
  };

  // ---------- EXPORT META ROWS ----------
  const buildNoteMetaRows = () => {
    const data = noteModal.data;
    if (!data) return [];
    const documentDate = data?.date || '';
    const documentId = data?.adjustmentNumber || '';
    const statusValue = data?.status;
    const statusText = statusValue === 1 ? 'Completed' : statusValue === 0 ? 'Pending' : 'Pending';
    const locationCode = profile?.pincode || profile?.locationCode || '';
    const locationName = profile?.city || profile?.locationName || '';
    const locationAddress = [profile?.address, profile?.city, profile?.pincode ? `${profile.pincode}` : null]
      .filter(Boolean).join(', ');
    const userId = user?.id || user?.userId || profile?.userId || '';

    return [
      { label: 'Note.No', value: documentId },
      { label: 'Location Code', value: locationCode },
      { label: 'Location Name', value: locationName },
      { label: 'Address', value: locationAddress },
      { label: 'Date', value: documentDate },
      { label: 'Reason', value: data?.reason || '' },
      { label: 'User ID', value: userId },
      { label: 'Status', value: statusText },
      { label: 'Remarks', value: data?.remarks || '' },
    ];
  };

  // ---------- GET NOTE EXPORT DATA ----------
  const getNoteExportData = () => {
    const noteItems = noteModal.data?.products || [];
    const headers = ['S.No', 'Product Code', 'Product Name', 'Variant Code', 'EAN Code', 'MRP', 'Cost Price', 'Qty', 'Amount'];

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
    const totalAmt = noteItems.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0).toFixed(2);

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

  // ---------- EXPORT NOTE PDF ----------
  const handleNoteExportPDF = async () => {
    const noteItems = noteModal.data?.products || [];
    if (noteItems.length === 0) {
      Alert.alert('No Data', 'There are no items to export.');
      return;
    }
    const { headers, exportRows } = getNoteExportData();
    const fileName = `Note_ADJ_${Date.now()}`;

    await exportToPDF(
      exportRows, headers, fileName,
      'STOCK ADJUSTMENT NOTE',
      profile?.businessName || user?.businessName || '',
      buildNoteMetaRows(),
    );
  };

  // ---------- EXPORT NOTE CSV ----------
  const handleNoteExportCSV = async () => {
    const noteItems = noteModal.data?.products || [];
    if (noteItems.length === 0) {
      Alert.alert('No Data', 'There are no items to export.');
      return;
    }
    const { headers, exportRows } = getNoteExportData();
    const fileName = `Note_ADJ_${Date.now()}`;

    await exportToCSV(
      exportRows, headers, fileName,
      profile?.businessName || user?.businessName || '',
      'STOCK ADJUSTMENT NOTE',
      buildNoteMetaRows(),
    );
  };

  // ---------- PRINT NOTE ----------
  const handleNotePrint = async () => {
    const noteItems = noteModal.data?.products || [];
    if (noteItems.length === 0) {
      Alert.alert('No Data', 'There are no items to print.');
      return;
    }

    const data = noteModal.data;
    const companyName = profile?.businessName || user?.businessName;
    const fullAddress = [profile?.address || user?.address, profile?.city || user?.city].filter(Boolean).join(', ');
    const userMobile = profile?.mobile || user?.mobile;
    const gstNo = profile?.gstNumber;
    const remarksText = data?.remarks || '';

    const metaRows = buildNoteMetaRows();
    const metaPairs = [];
    for (let i = 0; i < metaRows.length; i += 2) {
      metaPairs.push([metaRows[i], metaRows[i + 1] || null]);
    }

    const metaTableHtml = metaRows.length
      ? `<table class="meta-table"><tbody>
          ${metaPairs.map(([left, right]) => `
            <tr>
              <td class="meta-label">${left.label}</td>
              <td class="meta-colon">:</td>
              <td class="meta-value">${left.value}</td>
              <td class="meta-label">${right ? right.label : ''}</td>
              <td class="meta-colon">${right ? ':' : ''}</td>
              <td class="meta-value">${right ? right.value : ''}</td>
            </tr>
          `).join('')}
        </tbody></table>` : '';

    const totalItems = noteItems.length;
    const totalQty = noteItems.reduce((s, i) => s + (Number(i.qty) || 0), 0);
    const totalAmt = noteItems.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0).toFixed(2);

    const tableHeaders = `<th>S.No</th><th>Product Code</th><th>Product Name</th><th>Variant Code</th><th>EAN Code</th><th class="text-right">MRP</th><th class="text-right">Cost Price</th><th class="text-center">Qty</th><th class="text-right">Amount</th>`;

    const tableRows = noteItems.map((item, index) => `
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
    `).join('');

    const totalRow = `<td colspan="5" class="text-right">ITEMS: ${totalItems}</td><td class="text-right"></td><td class="text-right"></td><td class="text-center">${fmtInt(totalQty)}</td><td class="text-right">₹${fmtNum(totalAmt)}</td>`;

    const htmlContent = `
    <html><head><style>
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
    </style></head><body>
      <div class="header">
        ${companyName ? `<h1>${companyName.toUpperCase()}</h1>` : ''}
        ${fullAddress || userMobile ? `<p>${fullAddress || ''}${fullAddress && userMobile ? ' &nbsp;|&nbsp; ' : ''}${userMobile ? `Contact: ${userMobile}` : ''}</p>` : ''}
        ${gstNo ? `<p class="gst">GST.NO: ${gstNo}</p>` : ''}
      </div>
      <div class="thick-divider"></div>
      <div class="note-title">STOCK ADJUSTMENT NOTE</div>
      <div class="thin-divider"></div>
      ${metaTableHtml}
      <table class="table">
        <thead><tr>${tableHeaders}</tr></thead>
        <tbody>${tableRows}<tr class="totals-row">${totalRow}</tr></tbody>
      </table>
      <div class="footer">
        <div>${remarksText ? `<p><b>REMARKS</b></p><p>${remarksText}</p>` : ''}</div>
        <div class="footer-right">
          ${companyName ? `<p>For: ${companyName}</p>` : ''}
          <br/><br/>
          <p>Authorized Signatory</p>
        </div>
      </div>
    </body></html>`;

    try {
      await RNPrint.print({ html: htmlContent });
    } catch (error) {
      console.error('Print Error:', error);
      Alert.alert('Error', 'Could not generate Print view');
    }
  };

  // ---------- Row renderer ----------
  const renderItem = ({ item, index }) => {
    const isActive = Number(item.status) === 1;
    const sno = (currentPage - 1) * PAGE_SIZE + index + 1;

    return (
      <View style={styles.tableRow}>
        <Text style={[styles.rowText, { width: '8%' }]}>{sno}</Text>
        <Text style={[styles.rowText, { width: '10%' }]}>{item.stockType}</Text>
        <Text style={[styles.rowText, { width: '20%' }]}>{item.reason}</Text>
        <Text style={[styles.rowText, { width: '15%' }]}>{item.stockAdjustmentDate}</Text>
        <Text style={[styles.rowText, { width: '19%' }]}>{item.userName}</Text>
        <View style={{ width: '10%', alignItems: 'center' }}>
          <View style={[styles.statusBadge, isActive ? styles.statusActive : styles.statusInactive]}>
            <View style={[styles.statusDot, isActive ? styles.statusActiveDot : styles.statusInactiveDot]} />
            <Text
              style={[
                styles.statusText,
                isActive ? styles.statusActiveText : styles.statusInactiveText,
              ]}
            >
              {isActive ? 'Active' : 'Inactive'}
            </Text>
          </View>
        </View>
        <View style={{ width: '18%', justifyContent: 'center', alignItems: 'center' }}>
          <TouchableOpacity
            style={styles.rowActionButton}
            hitSlop={8}
            onPress={() => {
              if (isActive) {
                openNoteModal(item);
              } else {
                navigation.navigate('AddStockAdjustmentScreen', { id: item.id, mode: 'edit' });
              }
            }}
          >
            {isActive ? <EyeIcon /> : <EditIcon />}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ---------- LIST EXPORT ----------
  const buildExportRows = () =>
    filteredData.map((r, idx) => ({
      'S.No': idx + 1,
      Type: r.stockType,
      Reason: r.reason,
      Date: r.stockAdjustmentDate,
      User: r.userName,
      Status: Number(r.status) === 1 ? 'Y' : 'N',
    }));

  const handleExportCSV = async () => {
    if (isExporting) return;
    if (!filteredData.length) { Alert.alert('No Data', 'There is nothing to export.'); return; }
    try {
      setIsExporting(true);
      await exportToCSV(buildExportRows(), EXPORT_HEADERS, 'stock_adjustments', 'ZenxPOS', 'Stock Adjustments Report');
    } catch (e) {
      Alert.alert('CSV Export Error', e?.message ?? 'Unknown error');
    } finally { setIsExporting(false); }
  };

  const handleExportPDF = async () => {
    if (isExporting) return;
    if (!filteredData.length) { Alert.alert('No Data', 'There is nothing to export.'); return; }
    try {
      setIsExporting(true);
      await exportToPDF(buildExportRows(), EXPORT_HEADERS, 'stock_adjustments', 'Stock Adjustments Report', 'ZenxPOS');
    } catch (e) {
      Alert.alert('PDF Export Error', e?.message ?? 'Unknown error');
    } finally { setIsExporting(false); }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />

      <View style={styles.subContainer}>
        <View style={styles.categoryRowContainer}>
          <View>
            <Text style={styles.categoryText}>Stock Adjustments</Text>
            <Text style={styles.categorySubText}>Create or Manage Stock Adjustments</Text>
          </View>
          <TouchableOpacity style={styles.newCategoryTouchable} onPress={() => navigation.navigate('AddStockAdjustmentScreen')}>
            <PlusIcon />
            <Text style={styles.addNewCategoryText}>Add New</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterMainContainer}>
          <View style={styles.leftFilterContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search by Reason"
              placeholderTextColor={'var(--muted-color)'}
              value={searchText}
              onChangeText={text => { setSearchText(text); setCurrentPage(1); }}
              onSubmitEditing={handleSearch}
              returnKeyType="search"
            />

            <InlineDateField placeholder="From Date" value={fromDate} onChange={value => { setFromDate(value); setCurrentPage(1); }} style={{ height: 42, width: 150 }} />

            <InlineDateField placeholder="To Date" value={toDate} onChange={value => { setToDate(value); setCurrentPage(1); }} style={{ height: 42, width: 150 }} />

            <Dropdown
              style={styles.dropdown}
              data={statusData}
              labelField="label"
              valueField="value"
              placeholder="Status"
              value={status}
              onChange={item => { setStatus(item.value); setCurrentPage(1); }}
              placeholderStyle={styles.placeholderStyle}
              selectedTextStyle={styles.selectedTextStyle}
              itemTextStyle={styles.itemTextStyle}
              iconColor='var(--text-color)'
            />

            {Platform.OS !== 'ios' && activeDateField && (
              <DateTimePicker value={tempDate} mode="date" display="default" onChange={handleDateChange} />
            )}

            <Modal visible={Platform.OS === 'ios' && !!activeDateField} transparent animationType="slide" onRequestClose={closeDatePicker}>
              <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
                <View style={{ backgroundColor: 'var(--dropdown-bg)', paddingBottom: 30 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' }}>
                    <TouchableOpacity onPress={closeDatePicker}><Text style={{ color: colors.black, fontFamily: Fonts.FigtreeMedium }}>Cancel</Text></TouchableOpacity>
                    <TouchableOpacity onPress={handleIosDone}><Text style={{ color: 'var(--module-link)', fontFamily: Fonts.FigtreeSemiBold }}>Done</Text></TouchableOpacity>
                  </View>
                  <DateTimePicker value={tempDate} mode="date" display="spinner" onChange={handleDateChange} />
                </View>
              </View>
            </Modal>

            <TouchableOpacity style={styles.searchButton} onPress={handleSearch}><SearchIcon /></TouchableOpacity>
          </View>

          <View style={styles.exportWrap}>
            <TouchableOpacity
              style={styles.exportContainer}
              onPress={() => setShowExportMenu(v => !v)}
              activeOpacity={0.7}
              disabled={isExporting}
            >
              <ExportIcon />
              <Text style={styles.exportText}>{isExporting ? 'Exporting...' : 'Export'}</Text>
            </TouchableOpacity>

            {showExportMenu && !isExporting && (
              <View style={styles.exportMenu}>
                <TouchableOpacity style={styles.exportMenuItem} onPress={() => { setShowExportMenu(false); handleExportCSV(); }}>
                  <NewDownloadIcon color='var(--module-link)' /><Text style={styles.exportMenuText}>CSV</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.exportMenuItem} onPress={() => { setShowExportMenu(false); handleExportPDF(); }}>
                  <NewDownloadIcon color='var(--module-link)' /><Text style={styles.exportMenuText}>PDF</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        <View style={styles.tableContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator nestedScrollEnabled style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ width: '100%', minWidth: rS(760), flex: 1 }}>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerText, { width: '8%' }]}>S.No</Text>
            <Text style={[styles.headerText, { width: '10%' }]}>Type</Text>
            <Text style={[styles.headerText, { width: '20%' }]}>Reason</Text>
            <Text style={[styles.headerText, { width: '15%' }]}>Date</Text>
            <Text style={[styles.headerText, { width: '19%' }]}>User</Text>
            <Text style={[styles.headerText, { width: '10%' }]}>Status</Text>
            <Text style={[styles.headerText, { width: '18%' }]}>Actions</Text>
          </View>

          {loading ? (
            <View style={styles.loaderWrap}>
              <ActivityIndicator size="large" color='var(--module-link)' />
              <Text style={styles.loaderText}>Loading Stock Adjustments...</Text>
            </View>
          ) : (
            <FlatList
              data={paginatedData}
              keyExtractor={item => item.id.toString()}
              renderItem={renderItem}
              showsVerticalScrollIndicator={false}
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); fetchAdjustmentList(false); }}
              ListEmptyComponent={() => <Text style={styles.emptyText}>No Stock Adjustment Found</Text>}
            />
          )}
          </View>
          </ScrollView>
        </View>

        <View style={styles.paginationContainer}>
          <Pagination currentPage={currentPage} lastPage={lastPage} onPageChange={setCurrentPage} />
        </View>
      </View>

      {/* 📄 STOCK ADJUSTMENT NOTE PREVIEW — IN-PLACE OVERLAY */}
      <Modal
        visible={noteModal.visible}
        transparent
        animationType="fade"
        onRequestClose={closeNoteModal}
      >
        <View style={styles.noteOverlay}>
          <View style={styles.noteCard}>
            {/* Header */}
            <View style={styles.noteModalHeader}>
              <Text style={styles.noteModalTitle}>Stock Adjustment Note</Text>
              <TouchableOpacity onPress={closeNoteModal} hitSlop={10}>
                <Text style={styles.noteModalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Body */}
            {noteModal.loading ? (
              <View style={styles.noteModalLoaderWrap}>
                <ActivityIndicator size="large" color='var(--module-link)' />
                <Text style={styles.noteModalLoaderText}>Loading Note...</Text>
              </View>
            ) : (
              <ScrollView
                contentContainerStyle={styles.noteModalScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {noteModal.data ? (
                  <TransferNote data={noteModal.data} noteType="ADJUSTMENT" profile={profile} />
                ) : null}
              </ScrollView>
            )}

            {/* Bottom action bar */}
            <View style={styles.noteModalBottomBar}>
              <TouchableOpacity
                style={[styles.noteModalActionBtn, noteModal.loading && { opacity: 0.5 }]}
                onPress={handleNotePrint}
                disabled={noteModal.loading}
              >
                <Text style={styles.noteModalActionText}>Print</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.noteModalActionBtn, noteModal.loading && { opacity: 0.5 }]}
                onPress={handleNoteExportPDF}
                disabled={noteModal.loading}
              >
                <Text style={styles.noteModalActionText}>Export PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.noteModalActionBtn, noteModal.loading && { opacity: 0.5 }]}
                onPress={handleNoteExportCSV}
                disabled={noteModal.loading}
              >
                <Text style={styles.noteModalActionText}>Export CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.noteModalActionBtn, styles.noteModalActionBtnSecondary]}
                onPress={closeNoteModal}
              >
                <Text style={[styles.noteModalActionText, styles.noteModalActionTextSecondary]}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'var(--dropdown-bg)' },
  subContainer: {
    flex: 1,
    backgroundColor: 'var(--module-field)',
    paddingHorizontal: rS(12),
    paddingBottom: rV(10),
    borderTopColor: 'var(--border-color)',
    borderTopWidth: 1,
  },
  categoryRowContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: rS(10), marginTop: rV(12), justifyContent: 'space-between', alignItems: 'center' },
  categoryText: { color: 'var(--text-color)', fontFamily: Fonts.FigtreeSemiBold, fontSize: 20 },
  categorySubText: { color: 'var(--muted-color)', fontSize: 12, fontFamily: Fonts.FigtreeRegular, marginTop: rV(2) },
  newCategoryTouchable: {
    flexDirection: 'row',
    backgroundColor: 'var(--master-primary, var(--blue))',
    borderColor: 'var(--master-primary, var(--blue))',
    borderWidth: 1,
    borderRadius: 8,
    height: rV(36),
    alignItems: 'center',
    paddingHorizontal: rS(14),
  },
  addNewCategoryText: { marginLeft: rS(4), fontSize: 14, fontFamily: Fonts.FigtreeMedium, color: '#fff' },
  filterMainContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: rS(8), marginTop: rV(14), zIndex: 5 },
  leftFilterContainer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', flex: 1, minWidth: 0, gap: rS(8) },
  searchInput: {
    height: rV(42),
    backgroundColor: 'var(--module-field)',
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    width: rS(220),
    borderRadius: 8,
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
    paddingHorizontal: rS(12),
  },
  input: {
    height: rV(42),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(10),
    backgroundColor: 'var(--module-field)',
    width: rS(132),
  },
  clearIcon: { fontSize: 16, color: 'var(--muted-color)', fontFamily: Fonts.FigtreeMedium, marginLeft: rS(2) },
  dropdown: {
    height: rV(42),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: rS(10),
    backgroundColor: 'var(--dropdown-bg)',
    width: rS(132),
  },
  placeholderStyle: { fontSize: 14, color: 'var(--muted-color)', fontFamily: Fonts.FigtreeRegular },
  selectedTextStyle: { fontSize: 14, color: 'var(--text-color)', fontFamily: Fonts.FigtreeRegular },
  itemTextStyle: { fontSize: 13, color: 'var(--text-color)', fontFamily: Fonts.FigtreeRegular },
  searchButton: {
    width: rS(42),
    height: rV(42),
    backgroundColor: 'var(--blue)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  exportWrap: { position: 'relative', zIndex: 20 },
  exportContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: rS(132),
    paddingHorizontal: rS(12),
    height: rV(42),
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
  },
  exportText: { fontSize: 15, fontFamily: Fonts.FigtreeMedium, color: 'var(--module-link)', marginLeft: rS(3) },
  exportMenu: {
    position: 'absolute',
    top: rV(48),
    right: 0,
    width: rS(132),
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 9,
    paddingVertical: rV(4),
    elevation: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  exportMenuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', minHeight: rV(38), paddingVertical: rV(8), paddingHorizontal: rS(12) },
  exportMenuText: { color: 'var(--text-color)', fontSize: 14, fontFamily: Fonts.FigtreeMedium, marginLeft: rS(8) },
  tableContainer: {
    marginTop: rV(14),
    backgroundColor: 'var(--master-surface, var(--dropdown-bg))',
    borderWidth: 1,
    borderColor: 'var(--master-border, var(--border-color))',
    borderRadius: 12,
    overflow: 'hidden',
    flex: 1,
  },
  tableHeader: {
    flexDirection: 'row',
    minHeight: rV(48),
    backgroundColor: 'var(--master-table-head, var(--module-field))',
    paddingVertical: rV(8),
    paddingHorizontal: rS(12),
    alignItems: 'center',
  },
  headerText: { fontSize: 14, color: 'var(--muted-color)', fontFamily: Fonts.FigtreeMedium, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.4 },
  tableRow: { minHeight: rV(48), flexDirection: 'row', alignItems: 'center', paddingVertical: rV(6), paddingHorizontal: rS(10), borderBottomWidth: 1, borderBottomColor: 'var(--master-border, var(--border-color))' },
  rowActionButton: { minWidth: 40, minHeight: 40, justifyContent: 'center', alignItems: 'center' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  statusActive: { backgroundColor: 'var(--master-active-bg)' },
  statusInactive: { backgroundColor: 'var(--master-inactive-bg)' },
  statusDot: { width: 7, height: 7, borderRadius: 999 },
  statusActiveDot: { backgroundColor: 'var(--master-active-text)' },
  statusInactiveDot: { backgroundColor: 'var(--master-inactive-text)' },
  statusText: { fontSize: 12, fontFamily: Fonts.FigtreeSemiBold },
  statusActiveText: { color: 'var(--master-active-text)' },
  statusInactiveText: { color: 'var(--master-inactive-text)' },
  rowText: { fontSize: 14, color: 'var(--text-color)', fontFamily: Fonts.FigtreeRegular, textAlign: 'center' },
  emptyText: { textAlign: 'center', marginTop: rV(30), color: 'var(--muted-color)', fontSize: 14, fontFamily: Fonts.FigtreeRegular },
  loaderWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: rV(40) },
  loaderText: { marginTop: rV(10), color: 'var(--module-link)', fontSize: 13, fontFamily: Fonts.FigtreeRegular },
  paginationContainer: { paddingVertical: rV(6), backgroundColor: 'var(--master-surface, var(--dropdown-bg))', borderTopWidth: 1, borderTopColor: 'var(--master-border, var(--border-color))' },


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

  noteModalHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rS(14),
    backgroundColor: 'var(--dropdown-bg)',
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
    elevation: 3,
  },
  noteModalTitle: { fontSize: 15, color: 'var(--module-link)', fontFamily: Fonts.FigtreeSemiBold },
  noteModalClose: { fontSize: 20, color: 'var(--module-link)', fontFamily: Fonts.FigtreeMedium, paddingHorizontal: rS(4) },
  noteModalScrollContent: { padding: rS(8), paddingBottom: rV(40), alignItems: 'center' },
  noteModalLoaderWrap: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    // backgroundColor: "yellow",
    paddingVertical: rV(40),
    paddingHorizontal: rV(40),


  },
  noteModalLoaderText: { marginTop: rV(10), color: 'var(--module-link)', fontFamily: Fonts.FigtreeRegular, fontSize: 13 },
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
  noteModalActionText: { color: '#FFFFFF', fontSize: 12, fontFamily: Fonts.FigtreeSemiBold },
  noteModalActionBtnSecondary: { backgroundColor: 'var(--dropdown-bg)', borderWidth: 1, borderColor: 'var(--blue)' },
  noteModalActionTextSecondary: { color: 'var(--module-link)' },
});
