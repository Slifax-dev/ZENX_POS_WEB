import { businessToday } from '../../utils/serverClock';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from '../native';
import {  SafeAreaView  } from '../browser'
import {  Dropdown  } from '../browser'
import { DateTimePicker } from '../browser'
import { RNPrint } from '../browser'

import ReportHeader from '../components/ReportHeader';
import ReportCells, { formatReportCell } from '../components/ReportCells';
import Pagination from '../components/Pagination';

import { CalenderIcon as CalenderIcon } from '../icons'
import ApiServices from '../../api/apiServices'

import { Fonts } from '../browser'
import colors from '../constants/colors';
import {  rS, rV, rMS  } from '../browser'

import {HelperModule} from '../browser'
import useReportVariants from '../hooks/useReportVariants';
import { reportColumns } from '../utils/reportColumns';
import {
  buildPaymentCrossTab,
  displayReportRows,
  exportReportRows,
  formatReportDate,
  initialReportFilters,
  parseReportDate,
  reportConfig,
  reportPayload,
} from '../utils/reportRequests';
import {  exportToCSV, exportToPDF  } from '../browser'
import { AiButton } from '../browser'

// ==================================================
// HELPERS
// ==================================================

// The AI add-on offered on each report.
const REPORT_AI = { stock: 'stockAlerts', kot: 'prepForecast', profit: 'priceCheck' };

const choice = (label, value) => ({ label, value });

const types = [
  choice('Summary Report', 'summary'),
  choice('Detailed Report', 'detailed'),
];

const salesmanTypes = [
  choice('Commission Report', 'commission'),
  choice('Sales Report', 'sale'),
];

const escapeHTML = value =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const estimateReportTextWidth = value => String(value ?? '').length * 7.5;

// ==================================================
// FILTER FIELD WRAPPERS
// ==================================================

function Field({ label, children, style, required = false }) {
  return (
    <View style={[styles.filterBox, style]}>
      <Text allowFontScaling={false} style={styles.label}>
        {label}{required && <Text style={styles.required}> *</Text>}
      </Text>
      {children}
    </View>
  );
}

function Select({ label, value, options, onChange, disabled, fieldStyle, required = false }) {
  return (
    <Field
      label={label}
      style={fieldStyle}
      required={required}
    >
      <Dropdown
        style={styles.dropdown}
        data={options}
        labelField="label"
        valueField="value"
        value={value}
        placeholder="All"
        search
        searchPlaceholder="Search"
        onChange={item => onChange(item.value)}
        placeholderStyle={styles.placeholderStyle}
        selectedTextStyle={styles.selectedTextStyle}
        itemTextStyle={styles.itemTextStyle}
        inputSearchStyle={styles.inputSearchStyle}
        iconColor='var(--text-color)'
        maxHeight={250}
        disable={disabled}
      />
    </Field>
  );
}

function Toggle({ label, checked, onPress, style }) {
  return (
    <TouchableOpacity
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.toggle, style]}
      activeOpacity={0.8}
    >
      <View style={[styles.checkbox, checked && styles.checkboxSelected]}>
        {checked && <Text style={styles.checkboxTick}>✓</Text>}
      </View>
      <Text style={styles.toggleText}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function DataReportScreen({ kind }) {
  const config = reportConfig[kind];
  const helper = HelperModule();

  const [draft, setDraft] = useState(() => initialReportFilters(kind));
  const [applied, setApplied] = useState(() => initialReportFilters(kind));
  const [data, setData] = useState({
    rows: [],
    totals: {},
    options: {},
    pagination: {},
  });

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [error, setError] = useState('');
  const [tableViewportWidth, setTableViewportWidth] = useState(0);
  const [productSearchText, setProductSearchText] = useState('');
  const [productSearchResults, setProductSearchResults] = useState([]);
  const [productSearchLoading, setProductSearchLoading] = useState(false);

  // NEW: track the on-screen position of the search input so we can
  // anchor the modal dropdown exactly under it.
  const [productSearchAnchor, setProductSearchAnchor] = useState(null);
  const productSearchInputRef = useRef(null);

  const [picker, setPicker] = useState(null);
  const [pickerDate, setPickerDate] = useState(businessToday());

  const generation = useRef(0);
  const exportBusy = useRef(false);
  const productSearchRequest = useRef(0);

  const lookup = useReportVariants(helper, draft.itemCode, draft.variantId);

  // ==================================================
  // UPDATE DRAFT
  // ==================================================

  const update = (key, value) =>
    setDraft(previous => ({
      ...previous,
      [key]: value,
      ...(key === 'itemCode' ? { variantId: null, itemName: '' } : {}),
      ...(key === 'categoryId' ? { subCategoryId: null } : {}),
    }));

  // ==================================================
  // FETCH REPORT
  // ==================================================

  const fetchReport = useCallback(
    async (filters, page = 1) => {
      const request = ++generation.current;
      setLoading(true);
      setError('');
      try {
        const response = await helper.postMethod(
          config.endpoint,
          reportPayload(kind, filters, page)
        );
        if (request === generation.current) {
          if(!Array.isArray(response?.data?.rows))throw Error('Invalid report response');setData(response.data);
          setApplied(filters);
        }
      } catch (reason) {
        if (request === generation.current) {
          setData({ rows: [], totals: {}, options: {}, pagination: {} });
          setError(
            reason?.response?.data?.errors ||
            reason.message ||
            'Unable to load this report.'
          );
        }
      } finally {
        if (request === generation.current) setLoading(false);
      }
    },
    [config.endpoint, helper, kind]
  );

  const initial = useRef(initialReportFilters(kind));
  useEffect(() => {
    void fetchReport(initial.current);
    return () => {
      generation.current += 1;
    };
  }, [fetchReport]);

  // ==================================================
  // SEARCH / CLEAR
  // ==================================================

  const run = (overrides = {}) => {
    if (loading || exporting) return;

    const next = { ...draft, ...overrides, variantId: lookup.value };

    if (
      kind === 'stock' &&
      next.quantityOperator &&
      (String(next.quantity).trim() === '' ||
        !Number.isFinite(Number(next.quantity)))
    ) {
      Alert.alert(
        config.title,
        'Enter a valid quantity for the comparison.'
      );
      return;
    }

    if (next.itemCode.trim() && lookup.loading) {
      Alert.alert(
        config.title,
        'Product lookup is running. Please try Search when it finishes.'
      );
      return;
    }

    setDraft(previous => ({ ...previous, ...overrides }));
    void fetchReport(next);
  };

  const clear = () => {
    if (loading || exporting) return;
    productSearchRequest.current += 1;
    setProductSearchText('');
    setProductSearchResults([]);
    setProductSearchLoading(false);
    const next = initialReportFilters(kind);
    setDraft(next);
    void fetchReport(next);
  };

  const handleProductSearch = async text => {
    setProductSearchText(text);
    setProductSearchResults([]);
    setDraft(previous => ({
      ...previous,
      itemCode: '',
      itemName: '',
      variantId: null,
    }));

    const requestId = ++productSearchRequest.current;
    const searchStr = text.trim();
    if (searchStr.length < 2) {
      setProductSearchLoading(false);
      return;
    }

    setProductSearchLoading(true);
    try {
      const response = await helper.postMethod(
        ApiServices.zenxposSearchProducts,
        { searchStr }
      );
      if (requestId !== productSearchRequest.current) return;
      const payload = Array.isArray(response) ? response[0] : response;
      setProductSearchResults(
        payload?.success && Array.isArray(payload.data) ? payload.data : []
      );
    } catch (searchError) {
      if (requestId === productSearchRequest.current) {
        console.log('Report product search error:', searchError);
        setProductSearchResults([]);
      }
    } finally {
      if (requestId === productSearchRequest.current) {
        setProductSearchLoading(false);
      }
    }
  };

  const selectReportProduct = item => {
    productSearchRequest.current += 1;
    setProductSearchText('');
    setProductSearchResults([]);
    setProductSearchLoading(false);
    setDraft(previous => ({
      ...previous,
      itemCode: item.productCode || '',
      itemName: item.productFullName || '',
      variantId: item.variantId ?? null,
    }));
  };

  // Measure the input so we can anchor the modal under it.
  const measureProductSearchInput = () => {
    const node = productSearchInputRef.current;
    if (!node || typeof node.measureInWindow !== 'function') return;
    node.measureInWindow((x, y, width, height) => {
      setProductSearchAnchor({ x, y, width, height });
    });
  };

  // ==================================================
  // COLUMNS / TOTALS
  // ==================================================

  const columnType =
    kind === 'payment' && applied.crossTab
      ? 'crossTab'
      : kind === 'bills' && !applied.showSM
        ? 'hideSM'
        : applied.reportType;

  const paymentCrossTab = kind === 'payment' && !applied.crossTab
    ? buildPaymentCrossTab(data.rows || [], data.options?.paymentModes || [], data.totalCollection)
    : null;

  const columns = paymentCrossTab?.columns || reportColumns(
    kind,
    columnType,
    kind === 'sales' && applied.groupByTax,
    data.taxRates || []
  );

  const totals = paymentCrossTab?.totals || (
    kind === 'payment'
      ? { totalCollection: data.totalCollection }
      : kind === 'bills'
        ? {
          billAmount: data.totals?.billAmount,
          paymentSummary: data.totals?.amount,
        }
        : data.totals || {});
  const visibleRows = paymentCrossTab?.rows || displayReportRows(data.rows || []);

  const tablePaddingWidth = rMS(6);
  const tableColumns = columns.map(column => {
    const longestContentWidth = [column.label, ...visibleRows.map(row =>
      formatReportCell(column.key, row[column.key])
    ), formatReportCell(column.key, totals[column.key])]
      .reduce((widest, value) => Math.max(widest, estimateReportTextWidth(value)), 0);

    return {
      ...column,
      renderWidth: rMS(Math.max(48, longestContentWidth + 12)),
    };
  });
  const naturalReportWidth = tableColumns.reduce(
    (sum, column) => sum + column.renderWidth,
    tablePaddingWidth
  );
  const reportWidth = Math.max(naturalReportWidth, tableViewportWidth);

  // ==================================================
  // EXPORT
  // ==================================================

  const exportReport = async format => {
    if (exportBusy.current || loading || error) return;

    exportBusy.current = true;
    setExporting(true);
    setExportProgress('Preparing export...');

    try {
      const response = await helper.postMethod(
        config.endpoint,
        reportPayload(kind, applied, 1, true),
        { timeout: 120000 }
      );

      const complete = response.data;

      if (complete.rows.length !== complete.pagination.totalRecords) {
        throw new Error('Incomplete export received. Please retry.');
      }

      const exportPaymentCrossTab = kind === 'payment' && !applied.crossTab
        ? buildPaymentCrossTab(complete.rows || [], complete.options?.paymentModes || [], complete.totalCollection)
        : null;
      const exportColumns = exportPaymentCrossTab?.columns || reportColumns(
        kind,
        columnType,
        kind === 'sales' && applied.groupByTax,
        complete.taxRates || []
      );

      const exportTotals = exportPaymentCrossTab?.totals || (
        kind === 'payment'
          ? { totalCollection: complete.totalCollection }
          : kind === 'bills'
            ? {
              billAmount: complete.totals?.billAmount,
              paymentSummary: complete.totals?.amount,
            }
            : complete.totals || {});

      const rows = exportReportRows(exportPaymentCrossTab?.rows || complete.rows, exportColumns, exportTotals);
      const headers = exportColumns.map(c => c.label);
      const filename = `${kind}_report_${Date.now()}`;
      const subtitle =
        kind === 'stock'
          ? `As on ${applied.asOnDate}`
          : `${applied.fromDate} to ${applied.toDate}`;

      if (format === 'print') {
        setExportProgress('Preparing print...');
        await RNPrint.print({
          html: `<html><head><meta charset="utf-8"><style>@page{size:A4 landscape}body{font-family:sans-serif;font-size:9px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:4px}thead{display:table-header-group}</style></head><body><h2>${escapeHTML(
            config.title
          )}</h2><p>${escapeHTML(subtitle)}</p><table><thead><tr>${headers
            .map(h => `<th>${escapeHTML(h)}</th>`)
            .join('')}</tr></thead><tbody>${rows
              .map(
                row =>
                  `<tr>${headers
                    .map(h => `<td>${escapeHTML(row[h])}</td>`)
                    .join('')}</tr>`
              )
              .join('')}</tbody></table></body></html>`,
        });
      } else if (format === 'csv') {
        setExportProgress('Generating CSV...');
        await exportToCSV(rows, headers, filename, config.title, subtitle);
      } else {
        setExportProgress('Generating PDF...');
        await exportToPDF(rows, headers, filename, config.title, subtitle);
      }
    } catch (reason) {
      Alert.alert(
        'Export report',
        reason?.response?.data?.errors ||
        reason.message ||
        'Unable to export the report.'
      );
    } finally {
      exportBusy.current = false;
      setExporting(false);
      setExportProgress('');
    }
  };

  // ==================================================
  // FIELD RENDERERS
  // ==================================================

  const dateField = (key, label, fieldStyle) => (
    <Field label={label} required style={fieldStyle}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={styles.input}
        onPress={() => {
          if (loading || exporting) return;
          setPicker(key);
          setPickerDate(parseReportDate(draft[key]));
        }}
      >
        <Text style={styles.inputText} numberOfLines={1}>
          {draft[key]}
        </Text>
        <CalenderIcon />
      </TouchableOpacity>
    </Field>
  );

  const textField = (key, label, props = {}) => (
    <Field label={label}>
      <TextInput
        style={styles.input}
        value={draft[key]}
        onChangeText={text => update(key, text)}
        {...props}
      />
    </Field>
  );

  const all = options => [choice('All', null), ...(options || [])];

  const options = data.options || {};

  const groupingFilters = [
    'sales',
    'profit',
    'stock',
    'in',
    'out',
    'adjustment',
    'movement',
    'tax',
  ].includes(kind);

  const taxFilters = ['sales', 'profit', 'stock', 'tax'].includes(kind);

  const filterFieldCount =
    (groupingFilters ? 3 : 0) +
    (config.catalog ? 3 : 0) +
    (taxFilters ? 1 : 0) +
    (kind === 'stock' ? 2 + Number(!!draft.quantityOperator) : 2) +
    Number(kind === 'profit') +
    Number(kind === 'customer') +
    Number(kind === 'salesman') +
    Number(['payment', 'bills'].includes(kind)) +
    Number(['payment', 'bills', 'kot'].includes(kind)) +
    Number(kind === 'adjustment') +
    Number(kind === 'billwise');

  const firstFilterRowCapacity = groupingFilters ? 5 : 4;
  const remainingFilterFields =
    filterFieldCount <= firstFilterRowCapacity
      ? filterFieldCount
      : (filterFieldCount - firstFilterRowCapacity) % 4 || 4;
  const fourFilterLayout = kind === 'payment' && filterFieldCount === 4;
  const showActionsInline = remainingFilterFields < 3 || fourFilterLayout;

  const closePicker = () => {
    update(picker, formatReportDate(pickerDate));
    setPicker(null);
  };

  const filterActions = (
    <View style={[styles.actionButtons, fourFilterLayout && styles.fourFilterActions]}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={[
          styles.searchBtn,
          fourFilterLayout && styles.fourFilterSearchBtn,
          (loading || exporting) && styles.disabledButton,
        ]}
        onPress={() => run()}
        disabled={loading || exporting}
      >
        <Text style={styles.searchText}>Search</Text>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.8}
        accessibilityLabel="Clear filters"
        style={[
          styles.clearIconBtn,
          fourFilterLayout && styles.fourFilterRefreshBtn,
          (loading || exporting) && styles.disabledButton,
        ]}
        onPress={clear}
        disabled={loading || exporting}
      >
        <Text style={styles.clearIcon}>⟳</Text>
      </TouchableOpacity>
    </View>
  );

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <SafeAreaView style={styles.container}>
      <ReportHeader
        title={config.title}
        showReportType={!!config.types && !(kind === 'sales' && draft.groupByTax)}
        reportType={draft.reportType}
        reportTypeOptions={kind === 'salesman' ? salesmanTypes : types}
        onReportTypeChange={value => run({ reportType: value })}
        onExportCSV={() => void exportReport('csv')}
        onExportPDF={() => void exportReport('pdf')}
        onPrint={() => void exportReport('print')}
        disabled={loading || exporting}
        extra={REPORT_AI[kind] ? <AiButton feature={REPORT_AI[kind]} small /> : null}
      />

      <View style={styles.contentCard}>
        {/* ==================================================
            FILTER ROW
        ================================================== */}

        <View style={[styles.filtersRow, fourFilterLayout && styles.paymentFourFilterRow]}>
          {groupingFilters && (
            <>
              <Select
                label="Category"
                required
                fieldStyle={styles.categoryFilterBox}
                value={draft.categoryId}
                options={all(options.categories)}
                onChange={value => update('categoryId', value)}
                disabled={loading || exporting}
              />
              <Select
                label="Sub-Category"
                required
                fieldStyle={styles.compactFilterBox}
                value={draft.subCategoryId}
                options={all(
                  (options.subCategories || []).filter(
                    option =>
                      !draft.categoryId || option.categoryId === draft.categoryId
                  )
                )}
                onChange={value => update('subCategoryId', value)}
                disabled={loading || exporting}
              />
              <Select
                label="Brand"
                required
                fieldStyle={styles.compactFilterBox}
                value={draft.brandId}
                options={all(options.brands)}
                onChange={value => update('brandId', value)}
                disabled={loading || exporting}
              />
            </>
          )}
          {taxFilters && (
            <Select
              label="GST %"
              fieldStyle={styles.gstFilterBox}
              value={draft.gstPercentage}
              options={all(options.taxes)}
              onChange={value => update('gstPercentage', value)}
              disabled={loading || exporting}
            />
          )}

          {config.catalog && (
            <>
              <Field
                label="Search Product"
                style={styles.productSearchField}
              >
                <View style={styles.productSearchControl}>
                  <View
                    style={styles.productSearchInputWrap}
                    ref={productSearchInputRef}
                    onLayout={measureProductSearchInput}
                  >
                    <TextInput
                      style={styles.productSearchInput}
                      value={productSearchText}
                      onChangeText={handleProductSearch}
                      onFocus={() => {
                        measureProductSearchInput();
                        // re-trigger the search if the user re-focuses with text
                        if (productSearchText.trim().length >= 2) {
                          handleProductSearch(productSearchText);
                        }
                      }}
                      placeholder="Search by code, variant, EAN or Product name"
                      placeholderTextColor='var(--muted-color)'
                      autoCapitalize="none"
                      editable={!loading && !exporting}
                    />
                    {productSearchLoading && (
                      <ActivityIndicator size="small" color='var(--module-link)' />
                    )}
                  </View>
                </View>
              </Field>
              <Select
                label="Variant Code"
                value={lookup.value}
                options={all(lookup.options)}
                onChange={value => update('variantId', value)}
                disabled={loading || exporting}
              />
              <Field label="Product Name">
                <TextInput
                  style={[styles.input, !!lookup.productName && styles.readOnly]}
                  value={lookup.productName || draft.itemName}
                  editable={!lookup.productName}
                  placeholder={
                    lookup.loading ? 'Finding product...' : 'Product name'
                  }
                  onChangeText={value => update('itemName', value)}
                  placeholderTextColor='var(--muted-color)'
                />
              </Field>
            </>
          )}

          {kind === 'stock' ? (
            <>
              {dateField('asOnDate', 'As on Date', fourFilterLayout ? styles.fourFilterBox : undefined)}
              <Select
                label="Quantity comparison"
                value={draft.quantityOperator}
                options={[
                  choice('Any quantity', ''),
                  choice('Equal to (=)', '='),
                  choice('Less than (<)', '<'),
                  choice('Greater than (>)', '>'),
                ]}
                onChange={value => update('quantityOperator', value)}
                disabled={loading || exporting}
              />
              {!!draft.quantityOperator &&
                textField('quantity', 'Quantity', {
                  keyboardType: 'numbers-and-punctuation',
                  placeholder: '0',
                  placeholderTextColor: 'var(--muted-color)',
                })}
            </>
          ) : (
            <>
              {dateField('fromDate', 'From Date', fourFilterLayout ? styles.fourFilterBox : undefined)}
              {dateField('toDate', 'To Date', fourFilterLayout ? styles.fourFilterBox : undefined)}
            </>
          )}

          {kind === 'profit' && (
            <Select
              label="Cost price basis"
              value={draft.costBasis}
              options={[
                choice('Transaction cost (saved at sale)', 'transaction'),
                choice('Current master cost', 'master'),
              ]}
              onChange={value => update('costBasis', value)}
              disabled={loading || exporting}
            />
          )}

          {kind === 'customer' && (
            <Select
              label="Customer"
              value={draft.customerId}
              options={all(options.customers)}
              onChange={value => update('customerId', value)}
              disabled={loading || exporting}
            />
          )}

          {kind === 'salesman' && (
            <Select
              label="Salesman"
              value={draft.salesmanId}
              options={all(options.salesmen)}
              onChange={value => update('salesmanId', value)}
              disabled={loading || exporting}
            />
          )}

          {['payment', 'bills'].includes(kind) && (
            <Select
              label="Payment Mode"
              fieldStyle={fourFilterLayout ? styles.fourFilterBox : undefined}
              value={draft.paymentModeId}
              options={all(options.paymentModes)}
              onChange={value => update('paymentModeId', value)}
              disabled={loading || exporting}
            />
          )}

          {['payment', 'bills', 'kot'].includes(kind) && (
            <Select
              label="User"
              fieldStyle={fourFilterLayout ? styles.fourFilterUserBox : undefined}
              value={draft.userId}
              options={all(options.users)}
              onChange={value => update('userId', value)}
              disabled={loading || exporting}
            />
          )}

          {kind === 'adjustment' && (
            <Select
              label="Direction"
              value={draft.stockType}
              options={[
                choice('All', ''),
                choice('IN', 'IN'),
                choice('OUT', 'OUT'),
              ]}
              onChange={value => update('stockType', value)}
              disabled={loading || exporting}
            />
          )}

          {kind === 'billwise' &&
            textField('billNo', 'Bill No', {
              placeholder: 'All bills',
              placeholderTextColor: 'var(--muted-color)',
            })}

          {showActionsInline && filterActions}
        </View>

        {/* SEARCH / CLEAR */}
        {!showActionsInline && (
          <View style={styles.actionRow}>
            <View style={styles.actionButtons}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.searchBtn,
                  (loading || exporting) && styles.disabledButton,
                ]}
                onPress={() => run()}
                disabled={loading || exporting}
              >
                <Text style={styles.searchText}>Search</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                accessibilityLabel="Clear filters"
                style={[
                  styles.clearIconBtn,
                  (loading || exporting) && styles.disabledButton,
                ]}
                onPress={clear}
                disabled={loading || exporting}
              >
                <Text style={styles.clearIcon}>↻</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ==================================================
            TOGGLES / MESSAGES
        ================================================== */}

        {(kind === 'profit' || data.valuationNote || error) && (
          <View style={styles.messages}>
            {data.valuationNote && (
              <Text style={styles.hint}>{data.valuationNote}</Text>
            )}

            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}
          </View>
        )}

        {/* ==================================================
            EXPORT STATUS
        ================================================== */}

        {exporting && (
          <View style={styles.exportRow}>
            <View style={styles.exportProgressWrap}>
              <ActivityIndicator size="small" color='var(--module-link)' />
              <Text style={styles.exportProgressText}>
                {exportProgress || 'Exporting...'}
              </Text>
            </View>
          </View>
        )}

        {/* ==================================================
            ANDROID DATE PICKERS
        ================================================== */}

        {picker && Platform.OS !== 'ios' && (
          <DateTimePicker
            value={pickerDate}
            mode="date"
            maximumDate={kind === 'stock' ? businessToday() : undefined}
            onChange={(event, value) => {
              setPicker(null);
              if (value) update(picker, formatReportDate(value));
            }}
          />
        )}

        {/* ==================================================
            iOS DATE PICKER SHEET
        ================================================== */}

        {Platform.OS === 'ios' && (
          <Modal
            visible={!!picker}
            transparent
            animationType="slide"
            onRequestClose={() => setPicker(null)}
          >
            <View style={styles.pickerOverlay}>
              <View style={styles.pickerSheet}>
                <View style={styles.pickerHeader}>
                  <TouchableOpacity onPress={() => setPicker(null)}>
                    <Text
                      style={{
                        color: colors.black,
                        fontFamily: Fonts.FigtreeMedium,
                      }}
                    >
                      Cancel
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={closePicker}>
                    <Text
                      style={{
                        color: 'var(--module-link)',
                        fontFamily: Fonts.FigtreeSemiBold,
                      }}
                    >
                      Done
                    </Text>
                  </TouchableOpacity>
                </View>

                <DateTimePicker
                  value={pickerDate}
                  mode="date"
                  display="spinner"
                  maximumDate={kind === 'stock' ? businessToday() : undefined}
                  onChange={(event, value) => {
                    if (value) setPickerDate(value);
                  }}
                />
              </View>
            </View>
          </Modal>
        )}

        {/* ==================================================
            TABLE
        ================================================== */}

        <View
          style={styles.tableContainer}
          onLayout={({ nativeEvent }) => {
            const nextWidth = nativeEvent.layout.width;
            setTableViewportWidth(previous =>
              Math.abs(previous - nextWidth) > 1 ? nextWidth : previous
            );
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            persistentScrollbar
            nestedScrollEnabled
            directionalLockEnabled
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ minWidth: reportWidth }}
          >
            <View style={{ width: reportWidth, flex: 1 }}>
              <ReportCells columns={tableColumns} header />

              <FlatList
                style={styles.tableList}
                data={visibleRows}
                keyExtractor={row => String(row.id)}
                renderItem={({ item }) => (
                  <ReportCells
                    columns={tableColumns}
                    row={item}
                  />
                )}
                showsVerticalScrollIndicator={false}
                // ADDED: required on Android so gestures resolve with the parent ScrollView
                nestedScrollEnabled
                contentContainerStyle={
                  !loading && visibleRows.length === 0
                    ? styles.emptyContainer
                    : undefined
                }
                ListEmptyComponent={
                  !loading && (
                    <Text style={styles.emptyText}>
                      No records found for the selected filters.
                    </Text>
                  )
                }
              />
              <ReportCells
                columns={tableColumns}
                row={{ ...totals, id: paymentCrossTab ? '' : 'Total' }}
                total
              />
            </View>
          </ScrollView>
          {kind === 'sales' && (
            <View style={styles.groupTaxContainer}>
              <Toggle
                label="Group by Tax"
                checked={draft.groupByTax}
                onPress={() => run({ groupByTax: !draft.groupByTax })}
              />
            </View>
          )}
          {/* {kind === 'payment' && (
              <View style={styles.groupTaxContainer}>
                <Toggle
                  label="Cross Tab"
                  checked={draft.crossTab}
                  onPress={() => run({ crossTab: !draft.crossTab })}
                />
              </View>
            )} */}
          {kind === 'bills' && (
            <View style={styles.groupTaxContainer}>
              <Toggle
                label="Show SM Code"
                checked={draft.showSM}
                onPress={() => {
                  if (loading || exporting) return;
                  const next = !draft.showSM;
                  update('showSM', next);
                  setApplied(previous => ({ ...previous, showSM: next }));
                }}
              />
            </View>
          )}
        </View>

        {/* ==================================================
            PAGINATION
        ================================================== */}

        <View style={styles.paginationSection}>
          {/* <Text style={styles.recordsText}>
            {data.pagination?.totalRecords || 0} records
          </Text> */}
          <Pagination
            currentPage={data.pagination?.currentPage || 1}
            lastPage={data.pagination?.lastPage || 1}
            onPageChange={page => {
              if (!loading && !exporting) {
                void fetchReport(applied, page);
              }
            }}
          />
        </View>
      </View>

      {/* ==================================================
          PRODUCT SEARCH RESULTS (MODAL)
          — rendered OUTSIDE the scroll hierarchy so its
            ScrollView scrolls independently of the table.
          ================================================== */}

      <Modal
        transparent
        visible={productSearchResults.length > 0}
        animationType="fade"
        onRequestClose={() => setProductSearchResults([])}
      >
        <TouchableOpacity
          style={styles.productSearchBackdrop}
          activeOpacity={1}
          onPress={() => setProductSearchResults([])}
        >
          <View
            style={[
              styles.productSearchDropdownModal,
              productSearchAnchor && {
                top: productSearchAnchor.y + productSearchAnchor.height + 4,
                left: Math.max(8, productSearchAnchor.x),
                width: Math.min(
                  rMS(320),
                  productSearchAnchor.width > rMS(200)
                    ? productSearchAnchor.width
                    : rMS(280)
                ),
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            <ScrollView
              style={styles.productSearchResultsScroll}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
              {productSearchResults.map((item, index) => (
                <TouchableOpacity
                  key={`${item.productId}-${item.variantId}-${index}`}
                  activeOpacity={0.8}
                  style={styles.productSearchResult}
                  onPress={() => selectReportProduct(item)}
                >
                  <View style={styles.productSearchResultTop}>
                    <Text
                      numberOfLines={1}
                      style={styles.productSearchResultName}
                    >
                      {item.productFullName} - {item.packSize}
                    </Text>
                    <Text style={styles.productSearchResultPrice}>
                      ₹{item.salePrice}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={styles.productSearchResultMeta}>
                    {item.productCode || '—'}
                    {item.variantCode ? ` · ${item.variantCode}` : ''}
                  </Text>
                  {item?.eanCode && (
                    <Text numberOfLines={1} style={styles.productSearchResultMeta}>
                      {` · EAN ${item.eanCode}`}
                    </Text>
                  )}
                  <Text style={styles.productSearchResultMeta}>
                    <Text style={styles.productSearchResultMuted}>MRP: </Text>
                    ₹{item.mrp}
                    <Text style={styles.productSearchResultMuted}> · Unit Price: </Text>
                    ₹{item.salePrice}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

// ==================================================
// STYLES — aligned to the backup Reports screens
// ==================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'var(--module-field)',
  },

  contentCard: {
    flex: 1,
    marginHorizontal: rMS(18),
    marginTop: rV(2),
    marginBottom: rV(5),
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 8,
    paddingHorizontal: rMS(5),
    paddingTop: rV(12),
    paddingBottom: rV(5),
    borderTopColor: 'var(--border-color)',
    borderTopWidth: 1,
  },

  filtersRow: {
    position: 'relative',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: rS(4),
    overflow: 'visible',
    zIndex: 20,
    elevation: 20,
  },
  paymentFourFilterRow: {
    flexWrap: 'nowrap',
  },

  filterBox: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 0,
  },
  fourFilterBox: {
    flexGrow: 0,
    flexBasis: '14%',
    width: '14%',
    minWidth: 0,
  },
  fourFilterUserBox: {
    flexGrow: 0,
    flexBasis: '20%',
    width: '20%',
    minWidth: 0,
  },
  compactFilterBox: {
    flexBasis: '14%',
  },
  categoryFilterBox: {
    flexGrow: 0,
    flexBasis: '15%',
    width: '15%',
  },
  gstFilterBox: {
    flexGrow: 0,
    flexBasis: '14%',
    width: '14%',
  },
  productSearchField: {
    flexGrow: 0,
    flexBasis: '28%',
    width: '28%',
    position: 'relative',
    zIndex: 100,
    elevation: 100,
  },
  productSearchControl: {
    position: 'relative',
    zIndex: 1000,
    elevation: 1000,
  },
  productSearchInputWrap: {
    height: rV(25),
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 6,
    paddingHorizontal: rMS(8),
    backgroundColor: 'var(--module-field)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  productSearchInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 13,
  },

  // ==================================================
  // PRODUCT SEARCH DROPDOWN (MODAL)
  // ==================================================
  productSearchBackdrop: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  productSearchDropdownModal: {
    position: 'absolute',
    // fallback if anchor is unavailable:
    top: rV(120),
    left: rMS(18),
    width: rMS(280),
    maxHeight: rV(260),
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    overflow: 'hidden',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  productSearchResultsScroll: {
    flexGrow: 0,
  },
  productSearchResult: {
    paddingVertical: rV(8),
    paddingHorizontal: rS(10),
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
  },
  productSearchResultTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: rS(8),
  },
  productSearchResultName: {
    flex: 1,
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
  },
  productSearchResultPrice: {
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
  },
  productSearchResultMeta: {
    marginTop: rV(3),
    fontSize: 12,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
  },
  productSearchResultMuted: {
    color: 'var(--muted-color)',
  },

  label: {
    fontSize: 13,
    marginBottom: rV(3),
    color: 'var(--text-color)',
    fontWeight: '400',
    fontFamily: Fonts.FigtreeRegular,
  },
  required: {
    color: 'var(--module-danger)',
  },

  input: {
    height: rV(25),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: rMS(10),
    backgroundColor: 'var(--module-field)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 13,
  },

  inputText: {
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    flexShrink: 1,
  },

  readOnly: {
    backgroundColor: 'var(--module-field)',
  },

  dropdown: {
    height: rV(25),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: rMS(10),
    backgroundColor: 'var(--dropdown-bg)',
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

  inputSearchStyle: {
    height: 40,
    fontSize: 13,
    fontFamily: Fonts.FigtreeRegular,
    color: 'var(--text-color)',
    borderRadius: 6,
  },

  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(5),
    flexGrow: 0,
  },
  fourFilterActions: {
    flexBasis: '30%',
    minWidth: 0,
    justifyContent: 'space-between',
    gap: rS(8),
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: rV(6),
  },

  searchBtn: {
    backgroundColor: 'var(--blue)',
    height: rV(24),
    width: rMS(125),
    paddingHorizontal: rS(12),
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fourFilterSearchBtn: {
    width: undefined,
    flex: 1,
    minWidth: 0,
    paddingHorizontal: rS(4),
  },

  searchText: {
    color: '#FFFFFF',
    fontFamily: Fonts.FigtreeMedium,
    fontWeight: '600',
    fontSize: 12,
  },

  clearIconBtn: {
    width: rS(30),
    height: rV(24),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'var(--blue)',
    backgroundColor: 'var(--dropdown-bg)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fourFilterRefreshBtn: {
    flexShrink: 0,
  },

  clearIcon: {
    fontSize: 18,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeSemiBold,
    lineHeight: 20,
  },

  disabledButton: {
    opacity: 0.6,
  },

  // ==================================================
  // MESSAGES / TOGGLES
  // ==================================================

  messages: {
    paddingTop: rV(6),
    gap: rV(3),
  },

  hint: {
    color: 'var(--text-color)',
    fontSize: 12,
    fontFamily: Fonts.FigtreeRegular,
  },

  error: {
    color: 'var(--module-danger)',
    padding: rS(10),
    backgroundColor: 'var(--module-field)',
    borderRadius: 6,
    fontSize: 12,
    fontFamily: Fonts.FigtreeRegular,
  },

  toggle: {
    paddingVertical: rV(3),
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(7),
  },
  toggleText: {
    color: 'var(--module-link)',
    fontSize: 12,
    fontFamily: Fonts.FigtreeRegular,
  },

  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: 'var(--border-color)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'var(--dropdown-bg)',
  },

  checkboxSelected: {
    backgroundColor: 'var(--blue)',
    borderColor: 'var(--blue)',
  },

  checkboxTick: {
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 14,
    fontFamily: Fonts.FigtreeSemiBold,
  },

  // ==================================================
  // EXPORT STATUS
  // ==================================================

  exportRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: rV(8),
  },

  exportProgressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 'auto',
    gap: rS(6),
  },

  exportProgressText: {
    fontSize: 11,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeRegular,
  },

  // ==================================================
  // DATE PICKER
  // ==================================================

  pickerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },

  pickerSheet: {
    backgroundColor: 'var(--dropdown-bg)',
    paddingBottom: 30,
  },

  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
  },

  tableContainer: {
    marginTop: rV(3),
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    overflow: 'hidden',
    flex: 1,
    position: 'relative',
    zIndex: 0,
    elevation: 0,
  },
  groupTaxContainer: {
    height: rV(25),
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: rMS(10),
    borderTopWidth: 0.5,
    borderTopColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
  },
  tableList: {
    height: rV(270),
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: rV(30),
    color: 'var(--muted-color)',
    fontSize: 14,
    fontFamily: Fonts.FigtreeRegular,
  },

  // ==================================================
  // PAGINATION
  // ==================================================
  paginationSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: rS(12),
    paddingTop: rV(2),
    paddingBottom: rV(3),
  },
  recordsText: {
    fontSize: 12,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
});
