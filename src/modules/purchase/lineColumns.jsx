import { Text, TouchableOpacity, View } from '../native';
import { Icon } from '../browser'
import { costPriceOf, money, qty } from './api';
import { C, CellInput, styles } from './ui';

// Line columns shared by the purchase documents (PO, GRN, invoice, return), laid out like
// a supplier bill: product, quantity, rate, discount, GST and amount. Related figures share
// a cell (taxable value under the amount, GST amount under the rate %, the purchase UOM
// beside the quantity), so the table fits a small tablet without scrolling sideways.
// edit(line, field, value) applies one change (see editLine in api.js).

// Product name, then code · pack · HSN and any extra facts, then an optional note node.
export const productColumn = ({ facts = () => [], note, showVariantDetails = false } = {}) => ({
  key: 'product', title: 'Product', flex: 3, minWidth: 170, keep: true,
  render: (line, index) => {
    const hsn = line.hsn ? `HSN ${line.hsn}` : null;
    const extraFacts = facts(line, index).filter(Boolean);
    const codes = [line.variantCode, line.eanCode, line.hsn, ...extraFacts].filter(Boolean).join(' · ');
    return (
      <View>
        {showVariantDetails ? (
          <>
            <View style={[styles.inline, { alignItems: 'flex-start' }]}>
              <Text style={[styles.cellStrong, { flexShrink: 1 }]} numberOfLines={1}>{line.productName}</Text>
              {line.packSize ? <Text style={[styles.cellSub, { maxWidth: '45%' }]} numberOfLines={1}>{line.packSize}</Text> : null}
            </View>
            {codes ? <Text style={styles.cellSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{codes}</Text> : null}
          </>
        ) : (
          <>
            <Text style={styles.cellStrong} numberOfLines={2}>{line.productName}</Text>
            <Text style={styles.cellSub} numberOfLines={2}>{[line.productCode, line.packSize, hsn, ...extraFacts].filter(Boolean).join(' · ')}</Text>
          </>
        )}
        {note ? note(line, index) : null}
      </View>
    );
  },
});

// Quantity in base units. With a purchase UOM (from the product master) the UOM quantity
// sits above it; typing either fills the other.
export const qtyColumn = ({ edit, qtyKey = 'qty', title = 'Qty', canEdit = () => true }) => ({
  key: qtyKey, title, width: 112, align: 'right', keep: true,
  render: line => (line.purchaseUnit ? (
    <View style={styles.stack}>
      <View style={styles.inline}><CellInput value={line.units} editable={canEdit(line)} onChange={value => edit(line, 'units', value)} width={64} /><Text style={styles.unitLabel} numberOfLines={1}>{line.purchaseUnit}</Text></View>
      <View style={styles.inline}><CellInput small value={line[qtyKey]} editable={canEdit(line)} onChange={value => edit(line, qtyKey, value)} width={64} /><Text style={styles.unitLabel} numberOfLines={1}>{line.baseUnit || 'units'}</Text></View>
    </View>
  ) : <CellInput value={line[qtyKey]} editable={canEdit(line)} onChange={value => edit(line, qtyKey, value)} width={72} />),
});

// Editing either the before-GST rate or the GST-inclusive cost updates the other.
const inlineRateRow = { width: 184, justifyContent: 'center' };

export const rateColumn = ({ edit, canEdit = () => true, note, inline = false }) => ({
  key: 'rate', title: inline ? 'Basic Cost / Cost Price' : 'Rate / with GST', width: inline ? inlineRateRow.width : 100, align: 'right', keep: true,
  header: inline ? (
    <View style={[styles.inline, inlineRateRow]}>
      {['Basic Cost', 'Cost Price'].map(label => (
        <Text key={label} style={[styles.headCell, styles.fixedTableHeadCell, { width: 76, textAlign: 'right' }]}>{label}</Text>
      ))}
    </View>
  ) : null,
  render: line => (
    <View style={styles.stack}>
      <View style={inline ? [styles.inline, inlineRateRow] : styles.stack}>
        <CellInput value={line.rate} editable={canEdit(line)} onChange={value => edit(line, 'rate', value)} width={inline ? 76 : 92} />
        <CellInput small={!inline} value={line.cost} editable={canEdit(line)} onChange={value => edit(line, 'cost', value)} width={inline ? 76 : 92} />
      </View>
      {note ? note(line) : null}
    </View>
  ),
});

export const inputColumn = ({ key, title, value, onChange, width = 64, priority, keep }) => ({
  key, title, width: width + 4, align: 'right', priority, keep,
  render: line => <CellInput value={value(line)} onChange={next => onChange(line, next)} width={width} />,
});

// GST % with the GST amount under it. taxOf(line, index): the amount, or null if not known.
export const gstColumn = (taxOf = line => line.tax) => ({
  key: 'gst', title: 'GST', width: 76, align: 'right',
  render: (line, index) => {
    const tax = taxOf(line, index);
    return <View style={{ alignItems: 'flex-end' }}><Text style={styles.cell}>{qty(line.taxPercent)}%</Text>{tax === null || tax === undefined ? null : <Text style={styles.cellSub}>{money(tax)}</Text>}</View>;
  },
});

// Line total with the taxable value under it. valuesOf(line, index): { taxable, total } or null.
export const amountColumn = (valuesOf = line => line) => ({
  key: 'amount', title: 'Amount', width: 108, align: 'right', keep: true,
  render: (line, index) => {
    const value = valuesOf(line, index);
    if (!value) return <Text style={styles.cellSub}>—</Text>;
    return <View style={{ alignItems: 'flex-end' }}><Text style={styles.cellStrong}>{money(value.total)}</Text><Text style={styles.cellSub}>Taxable {money(value.taxable)}</Text></View>;
  },
});

export const removeColumn = (onRemove, canRemove = () => true) => ({
  key: 'remove', title: '', width: 30, align: 'center', keep: true,
  render: line => (canRemove(line) ? <TouchableOpacity accessibilityLabel="Remove product" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => onRemove(line)}><Icon name="trash-can-outline" size={20} color={C.danger} /></TouchableOpacity> : null),
});

// Saved documents (view screens).
export const viewUomText = line => (line.purchaseUnit && Number(line.caseQty) > 0
  ? `${qty(Number(line.qty ?? line.receivedQty) / Number(line.caseQty))} ${line.purchaseUnit} × ${qty(line.caseQty)}` : null);

// A quantity with free goods and the purchase UOM under it.
export const qtyViewColumn = ({ key = 'qty', title = 'Qty', value = line => line.qty, sub }) => ({
  key, title, width: 96, align: 'right', keep: true,
  render: line => {
    const lines = [line.freeQty ? `+ ${qty(line.freeQty)} free` : null, sub ? sub(line) : viewUomText(line)].filter(Boolean);
    return <View style={{ alignItems: 'flex-end' }}><Text style={styles.cellStrong}>{qty(value(line))}</Text>{lines.map(text => <Text key={text} style={styles.cellSub} numberOfLines={1}>{text}</Text>)}</View>;
  },
});

// Basic cost with the cost price (with GST) under it, and an optional note (e.g. the GRN rate).
export const rateViewColumn = ({ note, warn = true } = {}) => ({
  key: 'rate', title: 'Rate / with GST', width: 100, align: 'right', keep: true,
  render: line => (
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={styles.cell}>{money(line.rate)}</Text>
      <Text style={styles.cellSub}>{money(costPriceOf(line.rate, line.taxPercent))}</Text>
      {note && note(line) ? <Text style={[styles.cellSub, warn && { color: 'var(--module-warning)' }]}>{note(line)}</Text> : null}
    </View>
  ),
});

export const discViewColumn = (amountOf = line => (line.discountPercent ? `${qty(line.discountPercent)}%` : line.discountAmount ? money(line.discountAmount) : null)) => ({
  key: 'disc', title: 'Disc', width: 72, align: 'right', render: line => amountOf(line) || '—',
});
