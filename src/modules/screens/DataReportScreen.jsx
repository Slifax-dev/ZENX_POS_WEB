import { businessToday } from '../../utils/serverClock';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from '../native';
import {  SafeAreaView  } from '../browser'
import { ChevronDown } from 'lucide-react'
import { InlineDateField } from '../browser'
import { RNPrint } from '../browser'

import ReportHeader from '../components/ReportHeader';
import ReportCells, { formatReportCell } from '../components/ReportCells';
import Pagination from '../components/Pagination';

import ApiServices from '../../api/apiServices'

import { Fonts } from '../browser'
import {  rS, rV, rMS  } from '../browser'

import {HelperModule} from '../browser'
import useReportVariants from '../hooks/useReportVariants';
import { reportColumns } from '../utils/reportColumns';
import { periodOf, periodOptions, periods } from '../utils/periods';
import {
  buildPaymentCrossTab,
  displayReportRows,
  exportReportRows,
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

function Select({ label, value, options, onChange, disabled, required = false }) {
  const [query, setQuery] = useState(null)
  const trigger = useRef(null)
  const panel = useRef(null)
  // Keep the options outside the scrolling filter area's clipping boundary.
  const open = query !== null && !disabled
  useEffect(() => {
    if (!open) return
    const button = trigger.current
    const dropdown = panel.current
    const filters = button.closest('.report-filters')
    function position() {
      const rect = button.getBoundingClientRect()
      const bounds = filters.getBoundingClientRect()
      if (rect.bottom <= bounds.top || rect.top >= bounds.bottom) {
        setQuery(null)
        return
      }
      const above = window.innerHeight - rect.bottom < 240 && rect.top > window.innerHeight / 2
      Object.assign(dropdown.style, {
        left: rect.left + 'px', width: rect.width + 'px',
        top: above ? 'auto' : rect.bottom + 4 + 'px',
        bottom: above ? window.innerHeight - rect.top + 4 + 'px' : 'auto',
      })
    }
    position()
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    return () => {
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
    }
  }, [open])
  const selected = options.find(item => item.value === value)
  const matches = options.filter(item =>
    String(item.label).toLowerCase().includes((query || '').trim().toLowerCase())
  )

  function close() {
    setQuery(null)
    trigger.current.focus({ preventScroll: true })
  }

  function navigate(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    const items = [...panel.current.querySelectorAll('input,button')]
    const index = items.indexOf(event.target)
    if (event.key === 'Enter' && index === 0) {
      event.preventDefault()
      items[1]?.click()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      items[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
    }
  }

  return (
    <Field label={label} required={required}>
      <div className="report-select" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setQuery(null)
      }}>
        <button ref={trigger} className="retail-input" aria-label={label}
          aria-expanded={query !== null} disabled={disabled}
          onClick={() => setQuery(query === null ? '' : null)}
          onKeyDown={event => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setQuery('')
            }
          }}>
          <span>{selected?.label ?? 'All'}</span>
          <ChevronDown size={16} />
        </button>
        {open && (
          <div className="report-dropdown" ref={panel} onKeyDown={navigate}>
            <input autoFocus type="search" aria-label={'Search ' + label}
              className="retail-input" placeholder="Search" value={query}
              onChange={event => setQuery(event.target.value)} />
            <div className="report-options">
              {matches.map(item => (
                <button key={item.value ?? ''} aria-pressed={item.value === value}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => { onChange(item.value); close() }}>{item.label}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Field>
  )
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

  // A ready period fills both dates; Search then runs the report as before.
  const choosePeriod = label => {
    const range = periods().find(item => item.label === label);
    if (range) setDraft(previous => ({ ...previous, fromDate: range.fromDate, toDate: range.toDate }));
  };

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
    if (kind === 'payment' && parseReportDate(next.fromDate) > parseReportDate(next.toDate)) {
      Alert.alert(config.title, 'Check date range');
      return;
    }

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

  const dateField = (key, label) => (
    <Field label={label} required>
      <InlineDateField
        placeholder={label}
        value={draft[key]}
        disabled={loading || exporting}
        maximumDate={kind === 'stock' ? businessToday() : undefined}
        required
        openOnClick
        style={{ fontSize: 13 }}
        onChange={value => update(key, value)}
      />
    </Field>
  );

  const textField = (key, label, props = {}) => (
    <Field label={label}>
      <TextInput
        accessibilityLabel={label}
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

  const filterActions = (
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
        <Text style={styles.clearIcon}>⟳</Text>
      </TouchableOpacity>
    </View>
  );

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <SafeAreaView style={styles.container} dataSet={{ report: kind }}>
      <View style={styles.contentCard}>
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

        {/* ==================================================
            FILTER ROW
        ================================================== */}

        <div className="report-filters">
          {groupingFilters && (
            <>
              <Select
                label="Category"
                required
                value={draft.categoryId}
                options={all(options.categories)}
                onChange={value => update('categoryId', value)}
                disabled={loading || exporting}
              />
              <Select
                label="Sub-Category"
                required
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
                      accessibilityLabel="Search Product"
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
              {dateField('asOnDate', 'As on Date')}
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
              <Select label="Period" value={periodOf(draft.fromDate, draft.toDate)} options={periodOptions()} onChange={choosePeriod} disabled={loading || exporting} />
              {dateField('fromDate', 'From Date')}
              {dateField('toDate', 'To Date')}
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
              value={draft.paymentModeId}
              options={all(options.paymentModes)}
              onChange={value => update('paymentModeId', value)}
              disabled={loading || exporting}
            />
          )}

          {['payment', 'bills', 'kot'].includes(kind) && (
            <Select
              label="User"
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

          {filterActions}
        </div>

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
            style={{ flex: 1, minHeight: 0 }}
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
                accessibilityLabel="Report rows"
                style={styles.tableList}
                data={visibleRows}
                keyExtractor={row => String(row.id)}
                renderItem={({ item }) => (
                  <ReportCells
                    columns={tableColumns}
                    row={item}
                  />
                )}
                showsVerticalScrollIndicator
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
                row={{ ...totals, id: 'Total' }}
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
          {kind === 'payment' && (
              <View style={styles.groupTaxContainer}>
                <Toggle
                  label="By payment mode"
                  checked={draft.crossTab}
                  onPress={() => run({ crossTab: !draft.crossTab })}
                />
              </View>
            )}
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

        <View accessibilityLabel="Report pagination" style={styles.paginationSection}>
          {/* <Text style={styles.recordsText}>
            {data.pagination?.totalRecords || 0} records
          </Text> */}
          <Pagination
            style={{ maxWidth: '100%', flexWrap: 'wrap', rowGap: 6 }}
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
                top: Math.max(8, Math.min(productSearchAnchor.y + productSearchAnchor.height + 4, window.innerHeight - 268)),
                left: Math.max(8, Math.min(productSearchAnchor.x, window.innerWidth - 328)),
                width: Math.min(
                  window.innerWidth - 16,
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
    minHeight: 0,
    backgroundColor: 'var(--module-field)',
  },

  contentCard: {
    flex: 1,
    minHeight: 0,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: rV(5),
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingTop: rV(12),
    paddingBottom: rV(5),
    borderTopColor: 'var(--border-color)',
    borderTopWidth: 1,
  },

  filterBox: { minWidth: 0 },
  productSearchField: { zIndex: 100 },
  productSearchControl: {
    position: 'relative',
    zIndex: 1000,
    elevation: 1000,
  },
  productSearchInputWrap: {
    height: 40,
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
    marginBottom: 6,
    color: 'var(--text-color)',
    fontWeight: '400',
    fontFamily: Fonts.FigtreeRegular,
  },
  required: {
    color: 'var(--module-danger)',
  },

  input: {
    height: 40,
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


  readOnly: {
    backgroundColor: 'var(--module-field)',
  },

  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexGrow: 0,
  },
  searchBtn: {
    backgroundColor: 'var(--blue)',
    height: 40,
    flex: 1,
    paddingHorizontal: rS(12),
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },

  searchText: {
    color: '#FFFFFF',
    fontFamily: Fonts.FigtreeMedium,
    fontWeight: '600',
    fontSize: 12,
  },

  clearIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'var(--blue)',
    backgroundColor: 'var(--dropdown-bg)',
    justifyContent: 'center',
    alignItems: 'center',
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

  tableContainer: {
    minHeight: 195,
    marginTop: 16,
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
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: rMS(10),
    borderTopWidth: 0.5,
    borderTopColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
  },
  tableList: {
    flex: 1,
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
    paddingTop: 10,
    paddingBottom: rV(3),
  },
  recordsText: {
    fontSize: 12,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
});
