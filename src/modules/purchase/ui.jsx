import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, BackHandler, FlatList, Keyboard, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from '../native';
import {  useFocusEffect, useNavigation, useRoute  } from '../browser'
import {  SafeAreaView  } from '../browser'
import { DateTimePicker, InlineDateField } from '../browser'
import { Icon } from '../browser'
import { Toast } from '../browser'
import { CustomHeader } from '../browser'
import { BarcodeScannerModal } from '../browser'
import { KeyEvent } from '../browser'
import ProductSearchModal from '../components/ProductSearchModal';
import QtyPriceKeypad from '../components/QtyPriceKeypad';
import { Fonts } from '../browser'
import { businessToday } from '../../utils/serverClock';
import { dateFromText, errorText, money, PURCHASE, qty, STATUS, textFromDate, usePurchaseApi } from './api';
import {  usePlanAccess  } from '../browser'
import { usePurchaseAccess } from '../services/PurchaseAccess';

export const C = { primary: 'var(--module-link)', border: 'var(--border-color)', text: 'var(--text-color)', muted: 'var(--muted-color)', bg: 'var(--page-bg)', danger: 'var(--module-danger)', success: 'var(--module-success)', white: '#FFFFFF' };

// A column's share of the row, independent of what is inside it.
const colStyle = flex => ({ flexGrow: flex || 1, flexShrink: 1, flexBasis: 0, minWidth: 0 });

export const toastError = (title, error, fallback) => Toast.show({ type: 'error', text1: title, text2: errorText(error, fallback) });
export const toastOk = (title, text) => Toast.show({ type: 'success', text1: title, text2: text });

// Android back inside purchase: a screen first closes its own detail/editor (onBack returns
// true), otherwise it goes to the purchase dashboard instead of the sales dashboard.
export function usePurchaseBack(onBack) {
  const navigation = useNavigation();
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (onBack && onBack() === true) return true;
      if (!navigation.getState()?.routeNames?.includes('PurchaseDashboardScreen')) return false;
      navigation.navigate('PurchaseDashboardScreen', { at: Date.now() });
      return true;
    });
    return () => subscription.remove();
  }, [navigation, onBack]));
}

// Android back from a list screen's inner view: a document goes back to the list; an open
// form (new, edit, auto) asks first, so a stray back press does not throw away what was typed.
export function backFromView(mode, toList) {
  if (mode === 'list') return false;
  if (mode === 'view') { toList(); return true; }
  Alert.alert('Discard changes?', 'What you entered on this form will be lost.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: toList }]);
  return true;
}

// Whether a screen is part of the navigator and the user's role allows it (action 'view' to
// open it, 'add' to create there); links to other screens are shown only if so.
export function useCanOpen() {
  const navigation = useNavigation();
  const { can } = usePurchaseAccess();
  const names = navigation.getState()?.routeNames || [];
  return (name, action = 'view') => names.includes(name) && can(name, action);
}

// While the store is on its free trial of purchase: when it ends, and a way to the plans.
function TrialStrip() {
  const navigation = useNavigation();
  const { trial, canRequest } = usePlanAccess();
  if (!trial.active || !trial.onTrial.includes('purchase')) return null;
  return (
    <View style={styles.trialStrip}>
      <Icon name="gift-outline" size={16} color='var(--module-warning)' />
      <Text style={styles.trialText}>Free trial · Purchase is open until {trial.endsAt}</Text>
      {canRequest ? <TouchableOpacity onPress={() => navigation.navigate('SubscriptionScreen')}><Text style={styles.trialLink}>View plans</Text></TouchableOpacity> : null}
    </View>
  );
}

export function Screen({ title, subtitle, right, children }) {
  return (
    <SafeAreaView style={styles.safe}>
      <CustomHeader />
      <View style={styles.screen}>
        <TrialStrip />
        <View style={styles.titleBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </SafeAreaView>
  );
}

export function Btn({ label, icon, onPress, kind = 'primary', disabled, busy, small, style }) {
  const look = BUTTON[kind];
  return (
    <TouchableOpacity accessibilityRole="button" disabled={disabled || busy} onPress={onPress} activeOpacity={0.8}
      style={[styles.btn, small && styles.btnSmall, { backgroundColor: look.bg, borderColor: look.border }, (disabled || busy) && { opacity: 0.5 }, style]}>
      {busy ? <ActivityIndicator size="small" color={look.fg} /> : icon ? <Icon name={icon} size={small ? 16 : 18} color={look.fg} /> : null}
      <Text style={[styles.btnText, small && { fontSize: 13 }, { color: look.fg }]}>{label}</Text>
    </TouchableOpacity>
  );
}
const BUTTON = {
  primary: { bg: 'var(--blue)', border: 'var(--blue)', fg: C.white },
  secondary: { bg: 'var(--dropdown-bg)', border: 'var(--border-color)', fg: 'var(--text-color)' },
  danger: { bg: 'var(--dropdown-bg)', border: 'var(--red)', fg: C.danger },
  success: { bg: 'var(--module-success-fill)', border: 'var(--module-success-fill)', fg: C.white },
};

export function Badge({ status, label }) {
  const look = STATUS[status] || STATUS.draft;
  return <View style={[styles.badge, { backgroundColor: look.background }]}><Text style={[styles.badgeText, { color: look.color }]}>{label || look.label}</Text></View>;
}

export function Card({ title, right, children, style }) {
  return (
    <View style={[styles.card, style]}>
      {title || right ? <View style={styles.cardHead}><Text style={styles.cardTitle}>{title}</Text>{right}</View> : null}
      {children}
    </View>
  );
}

export function Field({ label, labelLines, required, error, hint, style, inputStyle, editable = true, onActivate, ...props }) {
  const fieldStyle = [styles.input, !editable && styles.inputReadOnly, error && { borderColor: 'var(--red)' }, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, inputStyle];
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label} numberOfLines={labelLines}>{label}{required ? <Text style={{ color: C.danger }}> *</Text> : null}</Text> : null}
      {onActivate ? (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={label}
          accessibilityValue={{ text: props.value || props.placeholder }}
          accessibilityState={{ disabled: !editable }} disabled={!editable} onPress={onActivate}>
          <TextInput placeholderTextColor='var(--muted-color)' value={props.value} placeholder={props.placeholder}
            editable={false} pointerEvents="none" importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden style={fieldStyle} />
        </TouchableOpacity>
      ) : <TextInput placeholderTextColor='var(--muted-color)' editable={editable} {...props} style={fieldStyle} />}
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// A value shown read-only in a form.
export function Info({ label, value, style, inline }) {
  return (
    <View style={[styles.field, inline && styles.inlineInfo, style]}>
      <Text style={[styles.label, inline && styles.inlineInfoLabel]}>{inline ? `${label}:` : label}</Text>
      <Text style={[styles.infoValue, inline && styles.inlineInfoValue]}>{value === null || value === undefined || value === '' ? '—' : value}</Text>
    </View>
  );
}

export function Choice({ options, value, onChange, disabled }) {
  return (
    <View style={styles.choiceRow}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <TouchableOpacity key={String(option.value)} disabled={disabled} onPress={() => onChange(option.value)} style={[styles.choice, active && styles.choiceActive, disabled && !active && { opacity: 0.5 }]}>
            <Text style={[styles.choiceText, active && { color: C.white }]}>{option.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// Suggestions for masters (suppliers, products) start after this many letters.
export const SEARCH_MIN = 3;

// A dropdown that opens a searchable list. options: [{ value, label, sub }]
// searchFirst: show nothing until SEARCH_MIN letters are typed (long master lists).
// loading / loadError / onReload: for options fetched by the screen. The reason a fetch failed is
// shown here because a toast is drawn behind an open pop-up.
export function Select({ label, required, value, options, onChange, placeholder = 'Select', disabled, error, style, allowClear, searchFirst, selectedDetail, triggerStyle, loading, loadError, onReload }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  // Where the field is on screen, so the list opens right under it.
  const field = useRef(null);
  const [place, setPlace] = useState(null);
  const show = () => {
    setSearch('');
    field.current.measureInWindow((x, y, width, height) => {
      const wide = Math.min(Math.max(width, 240), window.innerWidth - 16);
      const below = window.innerHeight - y - height - 12;
      const above = below < 240 && y > below;
      setPlace({
        left: Math.max(8, Math.min(x, window.innerWidth - wide - 8)), width: wide,
        maxHeight: Math.min(320, above ? y - 12 : below),
        ...(above ? { bottom: window.innerHeight - y + 4 } : { top: y + height + 4 }),
      });
      setOpen(true);
    });
  };
  const selected = options.find(option => String(option.value) === String(value));
  const term = search.trim().toLowerCase();
  const waiting = searchFirst && term.length < SEARCH_MIN;
  const shown = waiting ? [] : options.filter(option => !term || `${option.label} ${option.sub || ''}`.toLowerCase().includes(term));
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}{required ? <Text style={{ color: C.danger }}> *</Text> : null}</Text> : null}
      <View ref={field}>
      <TouchableOpacity disabled={disabled} onPress={show} style={[styles.input, styles.selectBox, disabled && styles.inputReadOnly, error && { borderColor: 'var(--red)' }, triggerStyle]}>
        <View style={styles.selectValue}>
          <Text numberOfLines={1} style={[styles.selectText, styles.selectLabel, !selected && { color: 'var(--module-link)' }]}>{selected ? selected.label : placeholder}</Text>
          {selected && selectedDetail ? <Text numberOfLines={1} style={styles.optionSub}>{selectedDetail}</Text> : null}
        </View>
        {!disabled ? <Icon name="chevron-down" size={18} color={C.muted} /> : null}
      </TouchableOpacity>
      </View>
      {error || loadError ? <Text style={styles.error}>{loadError || error}</Text> : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1 }}>
          <TouchableOpacity accessibilityLabel="Close list" activeOpacity={1} onPress={() => setOpen(false)} style={styles.dropBackdrop} />
          <View style={[styles.drop, place]}>
            {searchFirst || options.length > 8 ? <TextInput autoFocus value={search} onChangeText={setSearch} placeholder={searchFirst ? `Type at least ${SEARCH_MIN} letters` : 'Search'} placeholderTextColor='var(--muted-color)' style={[styles.input, { marginBottom: 8 }]} /> : null}
            <FlatList data={shown} keyExtractor={item => String(item.value)} keyboardShouldPersistTaps="handled"
              ListHeaderComponent={allowClear && value ? <TouchableOpacity style={styles.option} onPress={() => { onChange(null); setOpen(false); }}><Text style={[styles.optionText, { color: C.muted }]}>Clear selection</Text></TouchableOpacity> : null}
              ListEmptyComponent={loading ? <ActivityIndicator color={C.primary} style={{ marginVertical: 24 }} /> : loadError ? (
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.empty}>{loadError}</Text>
                  {onReload ? <Btn label="Try again" icon="refresh" onPress={onReload} /> : null}
                </View>
              ) : <Text style={styles.empty}>{waiting ? `Type at least ${SEARCH_MIN} letters of the name, code or GST No.` : 'Nothing found.'}</Text>}
              renderItem={({ item }) => (
                <TouchableOpacity style={[styles.option, String(item.value) === String(value) && { backgroundColor: 'var(--module-field)' }]} onPress={() => { onChange(item.value, item); setOpen(false); }}>
                  <View style={styles.optionRow}>
                    <View style={styles.selectValue}>
                      <Text style={styles.optionText}>{item.label}</Text>
                      {item.sub ? <Text style={styles.optionSub}>{item.sub}</Text> : null}
                    </View>
                    {item.trailingText ? <Text style={styles.optionSub}>{item.trailingText}</Text> : null}
                  </View>
                </TouchableOpacity>
              )} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

// DD-MM-YYYY date on the store's calendar; future dates blocked unless allowFuture.
export function DateField({ label, inline = false, required, value, onChange, disabled, allowFuture, allowClear, style }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}{required ? <Text style={{ color: C.danger }}> *</Text> : null}</Text> : null}
      {inline ? (
        <InlineDateField placeholder={label} value={value} onChange={onChange} disabled={disabled}
          required={!allowClear} openOnClick maximumDate={allowFuture ? undefined : businessToday()} />
      ) : <TouchableOpacity disabled={disabled} onPress={() => setOpen(true)} style={[styles.input, styles.selectBox, disabled && styles.inputReadOnly]}>
        <Text style={[styles.selectText, !value && { color: 'var(--module-link)' }]}>{value || 'DD-MM-YYYY'}</Text>
        {allowClear && value && !disabled ? <TouchableOpacity onPress={() => onChange('')}><Icon name="close-circle" size={18} color='var(--module-link)' /></TouchableOpacity> : <Icon name="calendar-month-outline" size={18} color={C.muted} />}
      </TouchableOpacity>}
      {open ? (
        <DateTimePicker value={dateFromText(value)} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} maximumDate={allowFuture ? undefined : businessToday()}
          onChange={(event, date) => { setOpen(false); if (event.type !== 'dismissed' && date) onChange(textFromDate(date)); }} />
      ) : null}
    </View>
  );
}

// Search box + status chips + "New" button above a list.
// The New button shows only if the user's role may add on this screen.
export function Toolbar({ search, onSearch, placeholder = 'Search number', statuses, status, onStatus, onNew, newLabel, extra, style }) {
  const route = useRoute();
  const { can } = usePurchaseAccess();
  const canAdd = can(route?.name, 'add');
  return (
    <View style={[styles.toolbar, style]}>
      <View style={styles.searchBox}>
        <Icon name="magnify" size={18} color={C.muted} />
        <TextInput value={search} onChangeText={onSearch} placeholder={placeholder} placeholderTextColor='var(--muted-color)' style={styles.searchInput} returnKeyType="search" />
      </View>
      {statuses ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
          {statuses.map(item => (
            <TouchableOpacity key={item.value || 'all'} accessibilityRole="button" accessibilityState={{ selected: status === item.value }}
              onPress={() => onStatus(item.value)} style={[styles.chip, status === item.value && styles.chipActive]}>
              <Text style={[styles.chipText, status === item.value && { color: C.white }]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}
      {extra}
      {onNew && canAdd ? <Btn label={newLabel || 'New'} icon="plus" onPress={onNew} /> : null}
    </View>
  );
}

// Table: columns [{ key, title, flex, width, minWidth, align, keep, render(row, index) }].
// Unless scrollColumns is enabled, columns that do not fit fold into a labelled line
// under each row, least important first: a column without `keep` folds before the ones
// declared ahead of it, unless `priority` says otherwise (a higher number folds first).
// width: a fixed width; minWidth: the least a flexible column needs (default 84).
// numbered: a leading # column. detail(row, index): extra content under the row.
// summary(column): a totals row (null for an empty cell). empty: text or an element (e.g. <Empty />). `virtualized` for full-screen
// lists (FlatList with paging); otherwise rows render inline inside a ScrollView.
const GAP = 10, ROW_PAD = 10;
const NUMBER_COLUMN = { key: '#', title: '#', width: 26, keep: true, align: 'center' };
const needs = column => column.width || column.minWidth || 84;
export function fitColumns(columns, available) {
  if (!available) return { shown: columns, folded: [] };
  const room = available - ROW_PAD * 2;
  const order = columns.map((column, index) => ({ column, rank: column.keep ? -1 : column.priority ?? index }))
    .filter(item => !item.column.keep).sort((a, b) => b.rank - a.rank).map(item => item.column);
  const hidden = new Set();
  const total = () => columns.filter(column => !hidden.has(column)).reduce((sum, column) => sum + needs(column), 0) + GAP * (columns.length - hidden.size - 1);
  for (const column of order) { if (total() <= room) break; hidden.add(column); }
  return { shown: columns.filter(column => !hidden.has(column)), folded: columns.filter(column => hidden.has(column)) };
}
const colStyleOf = column => ({
  ...(column.width ? { width: column.width, flexGrow: 0, flexShrink: 0 } : { ...colStyle(column.flex), minWidth: column.minWidth || 0 }),
  marginLeft: column.startRightGroup ? 'auto' : undefined,
});
const valueNode = (value, style = styles.cell) => (React.isValidElement(value) ? value : <Text style={style} numberOfLines={2}>{value === null || value === undefined || value === '' ? '—' : String(value)}</Text>);

const TableCellFocus = React.createContext(null);
const TableRowEditable = React.createContext(true);

export function Table({ columns: given, rows, onRowPress, keyOf = row => String(row.id), empty = 'Nothing here yet.', loading, onEndReached, footer, virtualized, numbered, detail, selectedDetailColumn, summary, fixedSummary = false, scrollRows, scrollToNewRow, onCellEditingChange, editableRowKey, onTouchEnd, scrollColumns }) {
  const [available, setAvailable] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const rowScroll = useRef(null);
  const lastRowCount = useRef(rows.length);
  const focusedCell = useRef(null);
  const viewport = useRef({ y: 0, height: 0 });
  const revealFocusedCell = useCallback(() => {
    const cell = focusedCell.current;
    const content = rowScroll.current?.getInnerViewRef();
    if (!cell || !content) return;
    cell.measureLayout(content, (_x, y, _width, height) => {
      if (focusedCell.current !== cell) return;
      const { y: offset, height: visibleHeight } = viewport.current;
      if (!visibleHeight) return;
      const top = y - 8;
      const bottom = y + height + 8 - visibleHeight;
      if (top < offset || bottom > offset) {
        rowScroll.current?.scrollTo({ y: Math.max(0, top < offset ? top : bottom), animated: false });
      }
    }, () => {});
  }, []);
  useEffect(() => {
    if (!onCellEditingChange) return undefined;
    const shown = Keyboard.addListener('keyboardDidShow', revealFocusedCell);
    const hidden = Keyboard.addListener('keyboardDidHide', () => focusedCell.current?.blur());
    return () => { shown.remove(); hidden.remove(); };
  }, [onCellEditingChange, revealFocusedCell]);
  const onCellFocus = cell => {
    focusedCell.current = cell;
    onCellEditingChange(true);
    requestAnimationFrame(revealFocusedCell);
  };
  const onCellBlur = cell => {
    if (focusedCell.current !== cell) return;
    focusedCell.current = null;
    onCellEditingChange(false);
  };
  const onRowsLayout = () => {
    if (rows.length > lastRowCount.current) rowScroll.current?.scrollToEnd({ animated: true });
    lastRowCount.current = rows.length;
  };
  const numberColumn = typeof numbered === 'string' ? { ...NUMBER_COLUMN, title: numbered, width: 44 } : NUMBER_COLUMN;
  const pinned = scrollColumns ? given.filter(column => column.pinRight) : [];
  const ordered = pinned.length ? [...given.filter(column => !column.pinRight), ...pinned] : given;
  const all = numbered ? [numberColumn, ...ordered] : ordered;
  const columnWidth = all.reduce((width, column) => width + needs(column), 0) + GAP * (all.length - 1) + ROW_PAD * 2;
  const tableWidth = Math.max(available, columnWidth);
  const pinnedWidth = pinned.reduce((width, column) => width + needs(column) + GAP, ROW_PAD);
  const pinStyle = pinned.length && available ? {
    left: available - pinnedWidth - ROW_PAD,
    width: pinnedWidth,
    transform: [{ translateX: scrollX }],
  } : null;
  const { shown, folded } = scrollColumns ? { shown: all, folded: [] } : fitColumns(all, available);
  const detailColumnIndex = shown.findIndex(column => column.key === selectedDetailColumn);
  const detailOffset = detailColumnIndex < 0 ? 0 : shown.slice(0, detailColumnIndex)
    .reduce((offset, column) => offset + needs(column) + GAP, 0) + (shown[detailColumnIndex].startRightGroup
    ? Math.max(0, available - ROW_PAD * 2 - shown.reduce((width, column) => width + needs(column), 0) - GAP * (shown.length - 1))
    : 0);
  const cellOf = (column, item, index) => (column === numberColumn ? <Text style={styles.cellSub}>{index + 1}</Text> : column.render ? column.render(item, index) : item[column.key]);
  function renderRow({ item, index }) {
    const selectToEdit = editableRowKey !== undefined;
    const selected = selectToEdit && keyOf(item, index) === editableRowKey;
    const rowStyle = [styles.row, index % 2 && styles.rowAlt, scrollRows && styles.fixedTableRow, selected && styles.selectedTableRow];
    const renderCell = (column, placeholder = false) => (
      <View key={column.key} style={[colStyleOf(column), { alignItems: column.align === 'right' ? 'flex-end' : column.align === 'center' ? 'center' : 'stretch' }]}>
        {placeholder ? null : valueNode(cellOf(column, item, index))}
      </View>
    );
    const extra = detail ? detail(item, index) : null;
    const alignedDetail = selected && detailColumnIndex >= 0 && extra;
    const body = (
      <TableRowEditable.Provider key={selected ? 'edit' : 'view'} value={!selectToEdit || selected}>
        <View style={styles.rowCells}>
          {shown.map(column => renderCell(column, pinStyle && column.pinRight))}
          {pinStyle ? (
            <Animated.View style={[styles.pinnedTableCell, index % 2 && styles.rowAlt, selected && styles.selectedTableRow, pinStyle]}>
              {pinned.map(column => renderCell(column))}
            </Animated.View>
          ) : null}
        </View>
        {alignedDetail ? (
          <View style={[styles.rowFold, styles.alignedRowFold, { paddingLeft: detailOffset }]}>
            <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rowCells}>
              {alignedDetail}
            </ScrollView>
          </View>
        ) : null}
        {folded.length || (extra && !alignedDetail) ? (
          <View style={styles.rowFold}>
            {folded.map(column => (
              <View key={column.key} style={styles.foldItem}>
                <Text style={styles.foldLabel}>{column.title}</Text>
                {valueNode(cellOf(column, item, index))}
              </View>
            ))}
            {alignedDetail ? null : extra}
          </View>
        ) : null}
      </TableRowEditable.Provider>
    );
    return onRowPress
      ? <TouchableOpacity onPress={() => onRowPress(item)} style={rowStyle}
        accessible={selected ? false : undefined} accessibilityState={selectToEdit ? { selected } : undefined}>{body}</TouchableOpacity>
      : <View style={rowStyle}>{body}</View>;
  }
  const totals = summary && rows.length ? (
    <View dataSet={fixedSummary ? { reportRow: "total" } : undefined} style={[styles.row, styles.summaryRow]}>
      <View style={styles.rowCells}>
        {shown.map(column => <View key={column.key} style={[colStyleOf(column), { alignItems: column.align === 'right' ? 'flex-end' : 'stretch' }]}>{valueNode(column === numberColumn ? null : summary(column), styles.cellStrong)}</View>)}
      </View>
      {folded.some(column => summary(column) !== null && summary(column) !== undefined) ? (
        <View style={styles.rowFold}>
          {folded.filter(column => summary(column) !== null && summary(column) !== undefined).map(column => (
            <View key={column.key} style={styles.foldItem}><Text style={styles.foldLabel}>{column.title}</Text>{valueNode(summary(column), styles.cellStrong)}</View>
          ))}
        </View>
      ) : null}
    </View>
  ) : null;
  const head = (
    <View dataSet={fixedSummary ? { reportRow: "header" } : undefined} style={[styles.row, styles.headRow, scrollRows && styles.fixedTableHead]}>
      <View style={styles.rowCells}>
        {shown.map(column => column.pinRight && pinStyle ? (
          <View key={column.key} style={colStyleOf(column)} />
        ) : column.header ? (
          <View key={column.key} style={colStyleOf(column)}>{column.header}</View>
        ) : (
          <Text key={column.key} style={[styles.headCell, scrollRows && styles.fixedTableHeadCell, colStyleOf(column), { textAlign: column.align || 'left' }]}>{column.title}</Text>
        ))}
        {pinStyle ? (
          <Animated.View style={[styles.pinnedTableCell, scrollRows ? styles.pinnedFixedTableHead : styles.pinnedTableHead, pinStyle]}>
            {pinned.map(column => (
              <Text key={column.key} style={[styles.headCell, scrollRows && styles.fixedTableHeadCell, colStyleOf(column), { textAlign: column.align || 'left' }]}>{column.title}</Text>
            ))}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
  const RowsContainer = scrollRows ? ScrollView : View;
  const onLayout = event => {
    const width = Math.round(event.nativeEvent.layout.width);
    if (Math.abs(width - available) > 1) setAvailable(width);
  };
  const table = (
    <View style={scrollColumns ? { width: tableWidth, alignSelf: 'stretch' } : scrollRows || virtualized ? { flex: 1, minHeight: fixedSummary ? 170 : 0 } : null}
      onTouchEnd={onTouchEnd} onLayout={scrollColumns ? undefined : onLayout}>
      {head}
      {virtualized ? <FlatList data={rows} keyExtractor={keyOf} onEndReached={onEndReached} onEndReachedThreshold={0.4} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={loading ? <ActivityIndicator style={{ margin: 24 }} color={C.primary} /> : React.isValidElement(empty) ? empty : <Text style={styles.empty}>{empty}</Text>}
        ListFooterComponent={<>{totals}{footer}</>}
        renderItem={renderRow} /> : (
        <RowsContainer {...(scrollRows ? {
          ...(fixedSummary ? { accessibilityLabel: "Report rows", style: { flex: 1 } } : {}),
          nestedScrollEnabled: true,
          keyboardShouldPersistTaps: 'handled',
          contentContainerStyle: !rows.length && [styles.fixedTableEmpty, scrollColumns && available > 0 && { width: available }],
          ref: rowScroll,
          ...(scrollToNewRow ? { onContentSizeChange: onRowsLayout } : {}),
          ...(onCellEditingChange ? {
            scrollEventThrottle: 16,
            onScroll: event => { viewport.current.y = event.nativeEvent.contentOffset.y; },
            onLayout: event => {
              viewport.current.height = event.nativeEvent.layout.height;
              revealFocusedCell();
            },
          } : {}),
        } : {})}>
          <TableCellFocus.Provider value={onCellEditingChange ? { onCellFocus, onCellBlur } : null}>
            {rows.length ? rows.map((item, index) => <React.Fragment key={keyOf(item, index)}>{renderRow({ item, index })}</React.Fragment>)
              : loading ? <ActivityIndicator style={{ margin: 24 }} color={C.primary} /> : React.isValidElement(empty) ? (
                <Animated.View style={scrollColumns && { transform: [{ translateX: scrollX }] }}>{empty}</Animated.View>
              ) : (
                <Animated.Text style={[styles.empty, scrollColumns && { transform: [{ translateX: scrollX }] }]}>
                  {empty}
                </Animated.Text>
              )}
          </TableCellFocus.Provider>
          {!fixedSummary && totals}
          {footer}
        </RowsContainer>
      )}
      {fixedSummary && !virtualized && totals}
    </View>
  );
  return scrollColumns ? (
    <Animated.ScrollView horizontal nestedScrollEnabled keyboardShouldPersistTaps="handled"
      style={{ flex: 1, minHeight: 0 }} onLayout={onLayout} scrollEventThrottle={16}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}>
      {table}
    </Animated.ScrollView>
  ) : table;
}

// A small labelled value or input inside a row's detail line (batch, expiry, MRP…).
export function Detail({ label, children, style }) {
  return <View style={[styles.foldItem, style]}><Text style={styles.foldLabel}>{label}</Text>{typeof children === 'string' || typeof children === 'number' ? <Text style={styles.cell}>{children}</Text> : children}</View>;
}

// A small input used inside grids. It shows its value as text and becomes a text box
// only when tapped: a page full of text boxes cannot be scrolled on Android, because a
// swipe that starts on a box goes to the box instead of the page.
export function CellInput({ value, onChange, width = 80, editable = true, placeholder, keyboardType = 'decimal-pad', align = 'right', maxLength, small }) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef(null);
  const tableFocus = useContext(TableCellFocus);
  const rowEditable = useContext(TableRowEditable);
  const text = value === undefined || value === null ? '' : String(value);
  const box = [styles.cellInput, small && styles.cellInputSmall, { width, textAlign: align }, !editable && styles.inputReadOnly];
  if (!rowEditable) {
    return (
      <View style={[styles.tableCellValue, { width, height: small ? 30 : 38 }]}>
        <Text numberOfLines={1} style={[styles.cell, { textAlign: align }]}>{text || '—'}</Text>
      </View>
    );
  }
  if (editing && editable) {
    return <TextInput ref={inputRef} value={text} onChangeText={onChange} keyboardType={keyboardType} maxLength={maxLength} placeholder={placeholder} placeholderTextColor='var(--muted-color)'
      style={[box, styles.cellInputActive]} autoFocus selectTextOnFocus onFocus={() => tableFocus?.onCellFocus(inputRef.current)}
      onBlur={() => { tableFocus?.onCellBlur(inputRef.current); setEditing(false); }}
      onSubmitEditing={() => { inputRef.current?.blur(); setEditing(false); }} />;
  }
  return (
    <TouchableOpacity activeOpacity={0.6} disabled={!editable} onPress={() => setEditing(true)} style={[box, styles.cellButton, { alignItems: align === 'left' ? 'flex-start' : align === 'center' ? 'center' : 'flex-end' }]}>
      <Text numberOfLines={1} style={[styles.cellButtonText, small && { fontSize: 12 }, !text && { color: 'var(--module-link)' }, !editable && { color: C.muted }]}>{text || placeholder || ''}</Text>
    </TouchableOpacity>
  );
}

export function Totals({ rows, style, compact }) {
  return (
    <View style={[styles.totals, style]}>
      {rows.filter(Boolean).map(([label, value, strong]) => (
        <View key={label} style={[styles.totalRow, compact && styles.compactTotalRow, compact && strong && styles.compactNet]}>
          <Text style={[styles.totalLabel, strong && styles.totalStrong, compact && styles.compactTotalLabel]}>{label}</Text>
          <Text style={[styles.totalValue, strong && styles.totalStrong, compact && styles.compactTotalValue, compact && strong && styles.compactNetValue]}>{typeof value === 'number' ? money(value) : value}</Text>
        </View>
      ))}
    </View>
  );
}

// Asks for a reason (cancel / reject / amend) and then runs onConfirm(reason).
export function ReasonModal({ visible, title, message, confirmLabel = 'Confirm', danger = true, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) setReason(''); }, [visible]);
  const submit = async () => {
    if (!reason.trim()) { Toast.show({ type: 'error', text1: title, text2: 'Give a reason.' }); return; }
    setBusy(true);
    try { await onConfirm(reason.trim()); } finally { setBusy(false); }
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View accessibilityLabel={title} style={[styles.sheet, { width: 460 }]}>
          <Text style={styles.sheetTitle}>{title}</Text>
          {message ? <Text style={[styles.hint, { marginVertical: 8, fontSize: 13 }]}>{message}</Text> : null}
          <Field label="Reason" required value={reason} onChangeText={setReason} multiline maxLength={255} autoFocus />
          <View style={styles.actions}>
            <Btn label="Go back" kind="secondary" onPress={onClose} />
            <Btn label={confirmLabel} kind={danger ? 'danger' : 'primary'} busy={busy} onPress={submit} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Product search for document lines: name, code or barcode.
export function ProductPicker({ visible, supplierId, onClose, onPick, exclude = [] }) {
  const api = usePurchaseApi();
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  const find = useCallback(async text => {
    if (text.trim().length < SEARCH_MIN) { setRows([]); return; }
    setLoading(true);
    try { setRows((await api.get(PURCHASE.products, { search: text.trim(), ...(supplierId ? { supplierId } : {}) })) || []); }
    catch (error) { toastError('Products', error, 'Could not search products.'); }
    finally { setLoading(false); }
  }, [api, supplierId]);
  useEffect(() => { if (visible) { setSearch(''); setRows([]); } }, [visible]);
  const onChange = text => { setSearch(text); clearTimeout(timer.current); timer.current = setTimeout(() => find(text), 300); };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { width: 640, maxHeight: '85%' }]}>
          <View style={styles.sheetHead}><Text style={styles.sheetTitle}>Add product</Text><TouchableOpacity onPress={onClose}><Icon name="close" size={22} color={C.muted} /></TouchableOpacity></View>
          <TextInput autoFocus value={search} onChangeText={onChange} placeholder="Product name, code or barcode" placeholderTextColor='var(--muted-color)' style={[styles.input, { marginBottom: 8 }]} />
          {loading ? <ActivityIndicator color={C.primary} style={{ margin: 12 }} /> : null}
          <FlatList data={rows} keyExtractor={item => String(item.variantId)} keyboardShouldPersistTaps="handled"
            ListEmptyComponent={!loading ? <Text style={styles.empty}>{search.trim().length < SEARCH_MIN ? `Type at least ${SEARCH_MIN} letters of the name, code or barcode.` : 'No products found.'}</Text> : null}
            renderItem={({ item }) => {
              const added = exclude.map(String).includes(String(item.variantId));
              return (
                <TouchableOpacity disabled={added} style={[styles.option, added && { opacity: 0.45 }]} onPress={() => onPick(item)}>
                  <Text style={styles.optionText}>{item.productName} <Text style={styles.optionSub}>({item.packSize})</Text></Text>
                  <Text style={styles.optionSub}>{item.productCode} · {item.variantCode}{item.eanCode ? ` · ${item.eanCode}` : ''} · Stock {qty(item.stock)} · Basic Cost {money(item.rate)} · GST {qty(item.taxPercent)}%{item.purchaseUnit ? ` · 1 ${item.purchaseUnit} = ${qty(item.caseQty)}` : ''}{added ? ' · already added' : ''}</Text>
                </TouchableOpacity>
              );
            }} />
        </View>
      </View>
    </Modal>
  );
}

// Product search for document lines. modalSearch opens ProductSearchModal (purchase invoice);
// without it the matches list right under the box inside the screen (PO and GRN), debounced,
// with ↑/↓ and Enter from a hardware keyboard. Enter on a barcode or code that matches exactly
// (or the only result) picks it, so a scanner can add items one after another.
// With onClearStagedProduct a pick stages the product (its name shows in the box) instead of
// clearing the box; focusRequest puts the cursor back for the next search.
const RESULT_LIMIT = 20;
const RESULT_LIST_HEIGHT = 264;
// Android key codes for the arrow keys of a hardware keyboard.
const KEY_DOWN = 20, KEY_UP = 19;
export function usePurchaseEntryFocus() {
  const [active, setActive] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setActive(focused.current));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setActive(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  const setFocused = value => {
    focused.current = value;
    setActive(value);
  };
  return [active, setFocused];
}

export function ProductSearch({ supplierId, exclude = [], onPick, disabled = false, disabledHint = 'Select the supplier first', modalSearch, stagedProduct, onClearStagedProduct, scanBarcode, searchItems, onInputFocusChange, highlightSearchButton, label, searchStyle, accessory, focusRequest }) {
  const api = usePurchaseApi();
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [searched, setSearched] = useState('');
  const [loading, setLoading] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [modalQuery, setModalQuery] = useState(null);
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const timer = useRef(null);
  const ticket = useRef(0);
  const input = useRef(null);
  const resultList = useRef(null);
  const resultTops = useRef([]);
  const handledFocusRequest = useRef(focusRequest);
  useEffect(() => () => {
    clearTimeout(timer.current);
    ticket.current++;
  }, []);
  const added = new Set(exclude.map(String));
  const term = search.trim();
  const searchProducts = useCallback(async value => (
    searchItems ? searchItems(value) : await api.get(PURCHASE.products, { search: value, ...(supplierId ? { supplierId } : {}) }) || []
  ), [api, searchItems, supplierId]);
  const searchModalProducts = useCallback(async value => (
    (await searchProducts(value)).map(item => ({ ...item, productFullName: item.productName, costPrice: item.rate }))
  ), [searchProducts]);
  const find = useCallback(async text => {
    const value = text.trim();
    if (value.length < SEARCH_MIN) { setRows([]); setSearched(''); return []; }
    const mine = ++ticket.current;
    setLoading(true);
    try {
      const found = await searchProducts(value);
      if (mine === ticket.current) { setRows(found); setSearched(value); }
      return found;
    } catch (error) { toastError('Products', error, 'Could not search products.'); return []; }
    finally { if (mine === ticket.current) setLoading(false); }
  }, [searchProducts]);
  const reset = () => { clearTimeout(timer.current); ticket.current++; setSearch(''); setRows([]); setSearched(''); setLoading(false); };
  const pick = item => {
    if (added.has(String(item.variantId))) { toastError('Products', null, `${item.productName} is already in the list.`); return; }
    onPick(item);
    setModalQuery(null);
    reset();
    // A staged product is finished in the entry fields, so let the keyboard go; otherwise stay ready for the next one.
    if (!onClearStagedProduct) requestAnimationFrame(() => input.current?.focus());
    else if (!modalSearch) Keyboard.dismiss();
  };
  const onChange = text => {
    if (stagedProduct) onClearStagedProduct?.();
    ticket.current++;
    setLoading(false);
    setSearch(text);
    clearTimeout(timer.current);
    if (!modalSearch) timer.current = setTimeout(() => find(text), 300);
  };
  const openSearch = (value = term) => {
    clearTimeout(timer.current);
    ticket.current++;
    setLoading(false);
    input.current?.blur();
    setModalQuery(value);
  };
  const submitCode = async (value, scanned = false) => {
    if (value.length < SEARCH_MIN) return;
    clearTimeout(timer.current);
    const pending = searched === value ? rows : find(value);
    const currentTicket = ticket.current;
    const found = await pending;
    if (currentTicket !== ticket.current) return;
    const lower = value.toLowerCase();
    const exact = found.filter(item => [item.eanCode, item.variantCode, item.productCode].some(code => code && String(code).toLowerCase() === lower));
    const choice = exact.length === 1 ? exact[0] : (!modalSearch || scanned) && found.length === 1 ? found[0] : null;
    if (choice) pick(choice);
    else if (modalSearch) openSearch(value);
  };
  const onScanned = code => {
    onClearStagedProduct?.();
    setSearch(code);
    submitCode(code, true);
  };
  const showResults = !modalSearch && !disabled && !stagedProduct && term.length >= SEARCH_MIN && searched === term;
  const shownRows = showResults ? rows.slice(0, RESULT_LIMIT) : [];
  const listening = focused && shownRows.length > 0;
  useEffect(() => { setHighlight(-1); }, [rows]);
  useEffect(() => {
    if (focusRequest === handledFocusRequest.current) return;
    handledFocusRequest.current = focusRequest;
    if (!disabled) requestAnimationFrame(() => input.current?.focus());
  }, [focusRequest, disabled]);
  // Arrow keys move through the matches only while the box has focus and the list is open.
  useEffect(() => {
    if (!listening) return undefined;
    const last = shownRows.length - 1;
    KeyEvent.onKeyDownListener(event => {
      if (event.keyCode === KEY_DOWN) setHighlight(current => Math.min(current + 1, last));
      else if (event.keyCode === KEY_UP) setHighlight(current => Math.max(current - 1, 0));
    });
    return () => KeyEvent.removeKeyDownListener();
  }, [listening, shownRows.length]);
  useEffect(() => {
    if (highlight < 0) return;
    resultList.current?.scrollTo({ y: Math.max(0, (resultTops.current[highlight] ?? 0) - 8), animated: true });
  }, [highlight]);
  const barcodeButton = scanBarcode ? (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Scan product barcode" accessibilityState={{ disabled }}
      disabled={disabled} hitSlop={8} onPress={() => { input.current?.blur(); setScannerOpen(true); }}>
      <Icon name="barcode-scan" size={20} color={disabled ? 'var(--module-link)' : C.primary} />
    </TouchableOpacity>
  ) : <Icon name="barcode-scan" size={20} color={disabled ? 'var(--module-link)' : C.primary} />;
  const scanner = scannerOpen ? <BarcodeScannerModal visible={scannerOpen} onClose={() => setScannerOpen(false)} onScanned={onScanned} /> : null;
  if (modalSearch) return (
    <View style={styles.productSearch}>
      <View style={[styles.searchBox, styles.productSearchBox, disabled && styles.productSearchDisabled]}>
        {barcodeButton}
        <TextInput ref={input} editable={!disabled} value={stagedProduct?.productName ?? search} onChangeText={onChange}
          onFocus={() => onInputFocusChange?.(true)} onBlur={() => onInputFocusChange?.(false)}
          onSubmitEditing={({ nativeEvent }) => {
            if (stagedProduct) { openSearch(); return; }
            const value = nativeEvent.text.trim();
            if (value.length < SEARCH_MIN) openSearch(value);
            else submitCode(value);
          }}
          selectTextOnFocus={!!stagedProduct} returnKeyType="search" autoCorrect={false} autoCapitalize="none"
          placeholder={disabled ? disabledHint : 'Name, code or barcode'} placeholderTextColor={disabled ? C.muted : 'var(--module-link)'}
          style={styles.searchInput} accessibilityLabel={disabled ? disabledHint : 'Search products'} accessibilityState={{ disabled }} />
        {loading ? <ActivityIndicator size="small" color={C.primary} /> : !disabled && (search || stagedProduct) ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear product search"
            onPress={() => { onClearStagedProduct?.(); reset(); }} hitSlop={4}>
            <Icon name="close-circle" size={18} color={C.muted} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open product search"
          style={highlightSearchButton && styles.productSearchButton}
          accessibilityState={{ disabled }} disabled={disabled} hitSlop={4} onPress={() => openSearch()}>
          <Icon name="magnify" size={22} color={disabled ? C.muted : C.primary} />
        </TouchableOpacity>
      </View>
      {modalQuery !== null ? <ProductSearchModal visible initialQuery={modalQuery} minChars={SEARCH_MIN}
        searchFn={searchModalProducts} onSelect={pick} onClose={() => setModalQuery(null)} /> : null}
      {scanner}
    </View>
  );
  // With an accessory (the entry fields) the list spans the whole row under it, so it never
  // squeezes into the width of the box.
  const attached = showResults && !accessory;
  const box = (
    <View style={[styles.searchBox, styles.productSearchBox, focused && !disabled && styles.productSearchFocused, disabled && styles.productSearchDisabled, attached && styles.productSearchOpen]}>
      <Icon name="magnify" size={20} color={disabled ? 'var(--muted-color)' : C.muted} />
      <TextInput ref={input} editable={!disabled} value={stagedProduct?.productName ?? search} onChangeText={onChange}
        onFocus={() => { setFocused(true); onInputFocusChange?.(true); }} onBlur={() => { setFocused(false); setHighlight(-1); onInputFocusChange?.(false); }}
        onSubmitEditing={() => {
          if (highlight >= 0 && shownRows[highlight]) pick(shownRows[highlight]);
          else if (!stagedProduct) submitCode(term);
        }}
        selectTextOnFocus={!!stagedProduct} blurOnSubmit={false} returnKeyType="search" autoCorrect={false} autoCapitalize="none"
        placeholder={disabled ? disabledHint : 'Type the name, code or barcode, or scan'} placeholderTextColor={disabled ? C.muted : 'var(--muted-color)'} style={styles.searchInput}
        accessibilityLabel={disabled ? disabledHint : 'Search products to add'} accessibilityState={{ disabled }} />
      {loading ? <ActivityIndicator size="small" color={C.primary} /> : !disabled && (search || stagedProduct) ? (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear product search" onPress={() => { onClearStagedProduct?.(); reset(); }} hitSlop={8}>
          <Icon name="close-circle" size={18} color='var(--muted-color)' />
        </TouchableOpacity>
      ) : null}
      {scanBarcode ? <View style={styles.productSearchDivider} /> : null}
      {scanBarcode ? barcodeButton : null}
    </View>
  );
  return (
    <View style={[styles.productSearch, accessory && styles.productSearchBar]}>
      {accessory ? (
        <View style={styles.productSearchRow}>
          <View style={[styles.productSearchColumn, searchStyle]}>
            {label ? <Text style={styles.label}>{label}</Text> : null}
            {box}
          </View>
          {accessory}
        </View>
      ) : <>{label ? <Text style={styles.label}>{label}</Text> : null}{box}</>}
      {!disabled && !stagedProduct && term.length > 0 && term.length < SEARCH_MIN ? <Text style={[styles.hint, styles.productSearchHint]}>Type at least {SEARCH_MIN} letters, or scan a barcode.</Text> : null}
      {showResults ? (
        <View style={[styles.productResults, accessory && styles.productResultsPanel]}>
          <View style={styles.productResultsHead}>
            <Text style={styles.productResultsTitle} numberOfLines={1}>
              {rows.length ? `${rows.length} ${rows.length === 1 ? 'match' : 'matches'} for “${term}”` : `No match for “${term}”`}
            </Text>
            {shownRows.length ? <Text style={styles.cellSub}>Tap to {onClearStagedProduct ? 'select' : 'add'} · ↑ ↓ and Enter on a keyboard</Text> : null}
          </View>
          <ScrollView ref={resultList} style={{ maxHeight: RESULT_LIST_HEIGHT }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {shownRows.length ? shownRows.map((item, index) => {
              const already = added.has(String(item.variantId));
              return (
                <TouchableOpacity key={String(item.variantId)} disabled={already} onPress={() => pick(item)}
                  onLayout={event => { resultTops.current[index] = event.nativeEvent.layout.y; }}
                  accessibilityRole="button" accessibilityState={{ disabled: already, selected: highlight === index }}
                  style={[styles.productResult, index === shownRows.length - 1 && { borderBottomWidth: 0 }, highlight === index && styles.productResultActive, already && { opacity: 0.5 }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.optionText} numberOfLines={1}>{item.productName} <Text style={styles.optionSub}>({item.packSize})</Text></Text>
                    <Text style={styles.optionSub} numberOfLines={1}>{[item.productCode, item.variantCode, item.eanCode].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <View style={styles.productFacts}>
                    <Text style={styles.productFact}>Stock <Text style={styles.productFactValue}>{qty(item.stock)}</Text></Text>
                    <Text style={styles.productFact}>Cost <Text style={styles.productFactValue}>{money(item.rate)}</Text></Text>
                    {item.mrp != null ? <Text style={styles.productFact}>MRP <Text style={styles.productFactValue}>{money(item.mrp)}</Text></Text> : null}
                    <Text style={styles.productFact}>GST <Text style={styles.productFactValue}>{qty(item.taxPercent)}%</Text></Text>
                    {item.purchaseUnit ? <Text style={styles.productFact}>1 {item.purchaseUnit} = <Text style={styles.productFactValue}>{qty(item.caseQty)}</Text></Text> : null}
                  </View>
                  {already ? <Text style={styles.productAdded}>Added</Text> : (
                    <View style={styles.productAdd}>
                      <Icon name={onClearStagedProduct ? 'arrow-right' : 'plus'} size={16} color={C.white} />
                      <Text style={styles.productAddText}>{onClearStagedProduct ? 'Select' : 'Add'}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            }) : <Text style={[styles.hint, { padding: 12, marginTop: 0 }]}>Check the spelling, or add the product in the product master.</Text>}
            {rows.length > RESULT_LIMIT ? <Text style={[styles.hint, { padding: 8, marginTop: 0, textAlign: 'center' }]}>Showing {RESULT_LIMIT} of {rows.length}. Type more to narrow it down.</Text> : null}
          </ScrollView>
        </View>
      ) : null}
      {scanner}
    </View>
  );
}

const PRODUCT_ENTRY_CONTROL_HEIGHT = 46;

// Search bar at the head of the PO / GRN lines: find a product inline, fill its quantity and
// prices, then Add Row. After a row is added the cursor goes back to the search box.
export function PurchaseProductEntry({ supplierId, disabledHint, lines, stagedLine, fields, onPick, onClear, onChange, onAdd, onInputFocusChange, useNumericKeypad, keypadTopInset, fitQuantityFields }) {
  const [keypad, setKeypad] = useState(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const adding = useRef(false);
  const activeKeypad = keypad && stagedLine?.key === keypad.lineKey ? keypad : null;
  const updateKeypad = edit => setKeypad(current => current && { ...current, draft: edit(current.draft ?? '') });
  // onAdd clears the staged line only when the row was accepted.
  useEffect(() => {
    if (stagedLine || !adding.current) return;
    adding.current = false;
    setFocusRequest(request => request + 1);
  }, [stagedLine]);
  const add = () => {
    adding.current = true;
    onAdd();
  };

  const entryFields = (
    <View style={productEntryStyles.fields}>
      {fields.map(([key, label, { readOnly = false } = {}]) => (
        <Field key={key} label={label} value={String(stagedLine?.[key] ?? '')} keyboardType="decimal-pad" editable={!!stagedLine && !readOnly}
          inputStyle={productEntryStyles.input}
          labelLines={fitQuantityFields && key === 'receivedQty' ? 1 : undefined}
          onActivate={useNumericKeypad && !readOnly ? () => {
            Keyboard.dismiss();
            setKeypad({ key, label, lineKey: stagedLine.key, draft: null });
          } : undefined}
          onFocus={() => onInputFocusChange?.(true)} onBlur={() => onInputFocusChange?.(false)}
          placeholder={key === 'rate' || key === 'cost' ? '0.00' : '0'} onChangeText={value => onChange(key, value)}
          style={[
            productEntryStyles.field,
            ['qty', 'receivedQty', 'freeQty', 'units', 'caseQty'].includes(key) && productEntryStyles.quantity,
            fitQuantityFields && productEntryStyles.flexibleField,
            fitQuantityFields && key === 'receivedQty' && productEntryStyles.receivedQtyField,
            fitQuantityFields && ['freeQty', 'discountPercent'].includes(key) && productEntryStyles.smallField,
            fitQuantityFields && ['rate', 'cost', 'mrp', 'salePrice'].includes(key) && productEntryStyles.priceField,
          ]} />
      ))}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add Row" accessibilityState={{ disabled: !stagedLine }}
        disabled={!stagedLine} onPress={add} style={[productEntryStyles.add, !stagedLine && productEntryStyles.disabled]}>
        <Icon name="plus" size={18} color={C.white} />
        <Text style={[styles.btnText, productEntryStyles.addText]}>Add Row</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={productEntryStyles.row}>
      <ProductSearch key={supplierId} scanBarcode stagedProduct={stagedLine} onClearStagedProduct={onClear}
        label="Add product" searchStyle={[productEntryStyles.search, fitQuantityFields && productEntryStyles.quantitySearch]} accessory={entryFields}
        focusRequest={focusRequest} supplierId={supplierId} disabled={!supplierId} disabledHint={disabledHint} onInputFocusChange={onInputFocusChange}
        exclude={lines.map(line => line.variantId)} onPick={onPick} />
      {activeKeypad ? (
        <QtyPriceKeypad visible allowDecimals label={activeKeypad.label} topInset={keypadTopInset}
          value={activeKeypad.draft ?? stagedLine[activeKeypad.key]} fresh={activeKeypad.draft === null}
          onKeyPress={key => updateKeypad(draft => {
            if (key === '.' && draft.includes('.')) return draft;
            return key === '.' && !draft ? '0.' : draft + key;
          })}
          onBackspace={() => updateKeypad(draft => draft.slice(0, -1))}
          onDone={() => {
            if (activeKeypad.draft !== null) onChange(activeKeypad.key, activeKeypad.draft);
            setKeypad(null);
          }}
          onClose={() => setKeypad(null)} />
      ) : null}
    </View>
  );
}

const productEntryStyles = StyleSheet.create({
  row: { zIndex: 2 },
  search: { flexBasis: 260, flexGrow: 1, flexShrink: 1, maxWidth: 400, minWidth: 0 },
  quantitySearch: { flexBasis: 224, maxWidth: 364 },
  fields: { flexBasis: 460, flexGrow: 2, flexShrink: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 6 },
  input: { height: PRODUCT_ENTRY_CONTROL_HEIGHT },
  field: { flexBasis: 72, flexGrow: 1, minWidth: 0, marginBottom: 10 },
  quantity: { flexBasis: 56 },
  flexibleField: { flexBasis: 0, minWidth: 50 },
  receivedQtyField: { minWidth: 88, flexGrow: 1.5 },
  smallField: { minWidth: 44, flexGrow: 0.8 },
  priceField: { minWidth: 60, flexGrow: 1.2 },
  add: { alignSelf: 'flex-end', flexDirection: 'row', height: PRODUCT_ENTRY_CONTROL_HEIGHT, paddingHorizontal: 12, gap: 4, marginBottom: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary },
  addText: { color: C.white },
  disabled: { backgroundColor: C.muted, opacity: 0.45 },
});

export function supplierGstinColumn(suppliers) {
  const suppliersById = new Map(suppliers.map(supplier => [String(supplier.id), supplier]));
  const suppliersByName = new Map();
  suppliers.forEach(supplier => {
    suppliersByName.set(supplier.name, suppliersByName.has(supplier.name) ? null : supplier);
  });
  return {
    key: 'gstin', title: 'GSTIN', width: 146, priority: 7,
    render: row => {
      const supplierId = row.supplierId ?? row.supplier?.id;
      const supplier = supplierId == null ? suppliersByName.get(row.supplierName) : suppliersById.get(String(supplierId));
      return row.supplierGstin || row.supplier?.gstin || supplier?.gstin;
    },
  };
}

export function useSupplierOptions() {
  const api = usePurchaseApi();
  const [suppliers, setSuppliers] = useState([]);
  const reload = useCallback(async () => {
    try { const rows=await api.get(PURCHASE.supplierOptions); if(!Array.isArray(rows))throw Error("Invalid supplier list"); setSuppliers(rows); }
    catch (error) { toastError('Suppliers', error, 'Could not load suppliers.'); }
  }, [api]);
  useEffect(() => { reload(); }, [reload]);
  return { suppliers, options: suppliers.map(item => ({ value: String(item.id), label: item.name, sub: `${item.code}${item.gstin ? ` · ${item.gstin}` : ''}` })), reload };
}

export function Empty({ icon = 'package-variant', text }) {
  return <View style={styles.emptyBox}><Icon name={icon} size={36} color='var(--module-link)' /><Text style={styles.empty}>{text}</Text></View>;
}

export function PurchaseViewSection({ title, icon, expanded, onToggle, children }) {
  return (
    <>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} onPress={onToggle} style={purchaseViewStyles.sectionToggle}>
        <Icon name={icon} size={16} color={C.primary} />
        <Text style={[styles.cardTitle, purchaseViewStyles.sectionTitle]}>{title}</Text>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
      </TouchableOpacity>
      {expanded ? <View style={purchaseViewStyles.sectionContent}>{children}</View> : null}
    </>
  );
}

// Collapsible head of a PO / GRN form: title and status, and while collapsed a one-line
// summary (supplier, dates…) so the lines get the room.
export function FormHeader({ icon = 'clipboard-text-outline', title, summary = [], status, expanded, onToggle, children, style }) {
  const showSummary = !expanded && summary.length > 0;
  return (
    <View style={[formStyles.header, style]}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} onPress={onToggle} style={formStyles.headerToggle}>
        <View style={formStyles.headerIcon}><Icon name={icon} size={16} color={C.primary} /></View>
        <View style={formStyles.heading}>
          <Text numberOfLines={1} style={[styles.cardTitle, formStyles.title, showSummary && formStyles.summaryTitle]}>{title}</Text>
          {showSummary ? (
            <View style={formStyles.summary}>
              {summary.map(({ label, value }) => (
                <Text key={label} numberOfLines={1} style={formStyles.summaryText}>
                  <Text style={formStyles.summaryLabel}>{label}</Text>{'  '}{value}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
        {status ? <Badge status={status} /> : null}
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} />
      </TouchableOpacity>
      {expanded ? <View style={formStyles.headerBody}>{children}</View> : null}
    </View>
  );
}

// Footer of a lines table: how many products and units, then the money totals.
export function LinesSummary({ count, units, rows, style }) {
  return (
    <View style={[formStyles.linesSummary, style]}>
      <View style={formStyles.linesCount}>
        <Icon name="format-list-numbered" size={16} color={C.muted} />
        <Text style={styles.cell}><Text style={styles.cellStrong}>{count}</Text> {count === 1 ? 'product' : 'products'}</Text>
        <Text style={styles.cell}>·  Qty <Text style={styles.cellStrong}>{qty(units)}</Text></Text>
      </View>
      <Totals compact style={formStyles.linesTotals} rows={rows} />
    </View>
  );
}

const formStyles = StyleSheet.create({
  header: { paddingHorizontal: 14, paddingVertical: 4, backgroundColor: 'var(--dropdown-bg)', borderRadius: 12, borderWidth: 1, borderColor: 'var(--border-color)' },
  headerToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  headerIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--module-selected)' },
  heading: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  title: { fontSize: 15 },
  summaryTitle: { maxWidth: '45%', flexShrink: 1 },
  summary: { flex: 1, minWidth: 0, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16 },
  summaryText: { minWidth: 0, flexShrink: 1, fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: C.text },
  summaryLabel: { fontFamily: Fonts.FigtreeRegular, color: C.muted },
  headerBody: { paddingTop: 8, paddingBottom: 6, borderTopWidth: 1, borderTopColor: 'var(--border-color)' },
  linesSummary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16, rowGap: 6, paddingTop: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: 'var(--border-color)', backgroundColor: '#FCFCFD' },
  linesCount: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  linesTotals: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', columnGap: 16, rowGap: 4, minWidth: 0, marginTop: 0, marginLeft: 'auto', paddingRight: 16 },
});

export const purchaseViewStyles = StyleSheet.create({
  content: { paddingHorizontal: 14, paddingBottom: 12, gap: 10 },
  card: { paddingVertical: 8, borderColor: 'var(--border-color)' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  headingTitle: { flex: 1, minWidth: 0 },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  info: { minWidth: 115, flexShrink: 1, marginTop: 6, marginBottom: 0 },
  sectionToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  sectionTitle: { flex: 1, fontSize: 14 },
  sectionContent: { gap: 6, paddingBottom: 6, borderTopWidth: 1, borderTopColor: 'var(--border-color)' },
  totalDetails: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, minWidth: 0, marginTop: 0 },
  products: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 8, borderColor: 'var(--border-color)', overflow: 'hidden' },
  history: { paddingVertical: 4, borderColor: 'var(--border-color)' },
  pending: { color: 'var(--module-warning)' },
  totals: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', columnGap: 16, rowGap: 4, minWidth: 0, marginTop: 0, paddingTop: 6, paddingLeft: 12, paddingRight: 28, borderTopWidth: 1, borderTopColor: 'var(--border-color)' },
  actions: { marginTop: 0, gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: 'var(--dropdown-bg)' },
});

export const purchaseListStyles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  toolbar: { marginHorizontal: 18, marginBottom: 10, paddingHorizontal: 10, paddingVertical: 8, gap: 8, backgroundColor: 'var(--dropdown-bg)', borderRadius: 10 },
  supplierFilter: { width: 170, maxWidth: '100%', marginBottom: 0 },
  table: { flex: 1, minHeight: 0, marginHorizontal: 18, marginBottom: 10, backgroundColor: 'var(--dropdown-bg)', borderWidth: 1, borderColor: C.border, borderRadius: 10, overflow: 'hidden' },
});

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  screen: { flex: 1, backgroundColor: C.bg },
  titleBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10, gap: 10 },
  title: { fontFamily: Fonts.FigtreeBold, fontSize: 17, color: C.text },
  subtitle: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: C.muted, marginTop: 2 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, height: 40, borderRadius: 8, borderWidth: 1 },
  btnSmall: { height: 32, paddingHorizontal: 10 },
  btnText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 14 },
  badge: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12 },
  card: { backgroundColor: 'var(--dropdown-bg)', borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardTitle: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 16, color: C.text },
  field: { marginBottom: 10 },
  label: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minHeight: 42, includeFontPadding: false, fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.text, backgroundColor: 'var(--dropdown-bg)' },
  inputReadOnly: { backgroundColor: 'var(--module-field)', color: C.muted },
  infoValue: { fontFamily: Fonts.FigtreeMedium, fontSize: 14, color: C.text, paddingVertical: 8 },
  inlineInfo: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingVertical: 4 },
  inlineInfoLabel: { marginBottom: 0 },
  inlineInfoValue: { flexShrink: 1, minWidth: 0, paddingVertical: 0 },
  selectBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectValue: { flex: 1, minWidth: 0 },
  selectLabel: { flex: 0 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectText: { flex: 1, fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.text },
  error: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.danger, marginTop: 3 },
  hint: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.muted, marginTop: 3 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: 'var(--dropdown-bg)' },
  choiceActive: { backgroundColor: 'var(--blue)', borderColor: 'var(--blue)' },
  choiceText: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  dropBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, cursor: 'default' },
  drop: { position: 'absolute', backgroundColor: 'var(--dropdown-bg)', borderRadius: 10, borderWidth: 1, borderColor: 'var(--border-color)', padding: 6, boxShadow: '0 12px 32px rgba(0,0,0,0.22)' },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { width: 520, maxHeight: '100%', overflow: 'auto', maxWidth: '100%', backgroundColor: 'var(--dropdown-bg)', borderRadius: 14, padding: 16 },
  sheetHead: { gap: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sheetTitle: { flexShrink: 1, minWidth: 0, fontFamily: Fonts.FigtreeBold, fontSize: 17, color: C.text },
  option: { paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: 'var(--border-color)', borderRadius: 6 },
  optionText: { fontFamily: Fonts.FigtreeMedium, fontSize: 14, color: C.text },
  optionSub: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.muted, marginTop: 2 },
  empty: { fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.muted, textAlign: 'center', margin: 20 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 30 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 10 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 8, paddingHorizontal: 10, height: 40, backgroundColor: 'var(--dropdown-bg)', width: 260 },
  searchInput: { flex: 1, fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.text, paddingVertical: 0 },
  productSearchBox: { width: '100%', height: PRODUCT_ENTRY_CONTROL_HEIGHT, borderColor: 'var(--blue)', borderWidth: 1.5 },
  productSearchButton: { width: 34, height: 34, borderRadius: 6, backgroundColor: 'var(--module-field)', alignItems: 'center', justifyContent: 'center' },
  productSearchDisabled: { backgroundColor: 'var(--module-field)', borderColor: C.border },
  productSearchOpen: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderColor: 'var(--blue)' },
  productSearch: { marginBottom: 10, zIndex: 2 },
  productSearchBar: { marginBottom: 0 },
  productSearchRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  productSearchColumn: { marginBottom: 10 },
  productSearchFocused: { borderColor: C.primary },
  productSearchDivider: { width: 1, alignSelf: 'stretch', marginVertical: 10, backgroundColor: 'var(--border-color)' },
  productSearchHint: { marginTop: -6, marginBottom: 8 },
  productResults: { borderWidth: 1.5, borderTopWidth: 0, borderColor: C.primary, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: 'var(--dropdown-bg)', overflow: 'hidden' },
  productResultsPanel: { borderTopWidth: 1.5, borderRadius: 8, marginBottom: 10 },
  productResultsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'var(--module-field)', borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' },
  productResultsTitle: { flexShrink: 1, fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: C.primary },
  productResultActive: { backgroundColor: 'var(--module-selected)' },
  productResult: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' },
  productFacts: { flexDirection: 'row', gap: 14, flexShrink: 0 },
  productFact: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.muted },
  productFactValue: { fontFamily: Fonts.FigtreeSemiBold, color: C.text },
  productAdd: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'var(--blue)', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  productAddText: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: C.white },
  productAdded: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: C.success, paddingHorizontal: 6 },
  chip: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'var(--dropdown-bg)' },
  chipActive: { backgroundColor: 'var(--blue)', borderColor: 'var(--blue)' },
  chipText: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  row: { paddingHorizontal: 10, paddingVertical: 9, backgroundColor: 'var(--dropdown-bg)', borderBottomWidth: 1, borderBottomColor: 'var(--border-color)' },
  rowCells: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowFold: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 6, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'var(--border-color)', borderStyle: 'dashed' },
  alignedRowFold: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch' },
  foldItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  foldLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 12, color: C.muted },
  summaryRow: { backgroundColor: 'var(--module-field)', borderTopWidth: 1, borderTopColor: C.border },
  trialStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginTop: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: 'var(--module-field)', borderWidth: 1, borderColor: 'var(--red)' },
  trialText: { flex: 1, fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--module-warning)' },
  trialLink: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: C.primary, textDecorationLine: 'underline' },
  rowAlt: { backgroundColor: 'var(--module-field)' },
  headRow: { backgroundColor: 'var(--module-field)', borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  fixedTableHead: { minHeight: 36, paddingVertical: 6, justifyContent: 'center', backgroundColor: 'var(--blue)', borderBottomColor: 'var(--border-color)' },
  fixedTableHeadCell: { color: C.white },
  pinnedTableCell: { position: 'absolute', top: 0, bottom: 0, paddingLeft: GAP - 1, paddingRight: ROW_PAD, flexDirection: 'row', gap: GAP, alignItems: 'center', backgroundColor: 'var(--dropdown-bg)', borderLeftWidth: 1, borderLeftColor: C.border, zIndex: 1 },
  pinnedTableHead: { backgroundColor: 'var(--module-field)' },
  pinnedFixedTableHead: { backgroundColor: 'var(--blue)' },
  fixedTableRow: { paddingVertical: 6, borderBottomColor: 'var(--border-color)' },
  selectedTableRow: { backgroundColor: 'var(--module-field)' },
  tableCellValue: { justifyContent: 'center', paddingHorizontal: 8 },
  fixedTableEmpty: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  headCell: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 12, color: 'var(--text-color)' },
  cell: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: C.text },
  cellStrong: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: C.text },
  cellSub: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: C.muted },
  cellInput: { borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 6, height: 38, paddingHorizontal: 8, paddingVertical: 0, fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.text, textAlign: 'right', textAlignVertical: 'center', includeFontPadding: false, backgroundColor: 'var(--dropdown-bg)' },
  cellInputActive: { borderColor: 'var(--blue)' },
  cellInputSmall: { height: 30, fontSize: 12, borderColor: 'var(--border-color)', backgroundColor: 'var(--module-field)' },
  unitLabel: { width: 40, fontFamily: Fonts.FigtreeMedium, fontSize: 11, color: C.muted },
  stack: { alignItems: 'flex-end', gap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cellButton: { justifyContent: 'center' },
  cellButtonText: { fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.text, includeFontPadding: false },
  totals: { alignSelf: 'flex-end', minWidth: 300, marginTop: 10 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, gap: 20 },
  totalLabel: { fontFamily: Fonts.FigtreeRegular, fontSize: 14, color: C.muted },
  totalValue: { fontFamily: Fonts.FigtreeMedium, fontSize: 14, color: C.text },
  totalStrong: { fontFamily: Fonts.FigtreeBold, fontSize: 16, color: C.text },
  compactTotalRow: { alignItems: 'center', gap: 6 },
  compactTotalLabel: { fontSize: 13 },
  compactTotalValue: { fontVariant: ['tabular-nums'], fontSize: 15, textAlign: 'right' },
  compactNet: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: 'var(--module-field)' },
  compactNetValue: { fontSize: 17, color: C.primary },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  col: { flexGrow: 1, flexBasis: 220 },
  note: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: 'var(--text-color)', backgroundColor: 'var(--module-field)', borderRadius: 8, padding: 10, borderWidth: 1, borderColor: C.border },
  warn: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: 'var(--module-warning)', backgroundColor: 'var(--module-field)', borderRadius: 8, padding: 10, borderWidth: 1, borderColor: 'var(--red)' },
});
