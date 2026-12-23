import { View, Text } from '../../native';

const money = value => {
  if (value === null || value === undefined) {
    return '0.00';
  }
  return Number(value).toFixed(2);
};

const hasPositive = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
};

const hasNonZero = value => {
  const n = Number(value);
  return Number.isFinite(n) && n !== 0;
};

const ReceiptTotals = ({ totals, styles }) => {
  return (
    <>
      {/* Total Items / Qty — always show */}
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Total Items/Qty:</Text>
        <Text style={styles.totalValue}>
          {totals.totalItems}/{money(totals.totalQty)}
        </Text>
      </View>

      {/* Subtotal — always show */}
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Subtotal:</Text>
        <Text style={styles.totalValue}>
          {money(totals.subtotal)}
        </Text>
      </View>

      {/* Discount — only if positive */}
      {hasPositive(totals.discount) && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Discount:</Text>
          <Text style={styles.totalValue}>
            {money(totals.discount)}
          </Text>
        </View>
      )}

      {/* Additional Charge — only if positive */}
      {hasPositive(totals.additionalCharge) && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Additional Charge:</Text>
          <Text style={styles.totalValue}>
            {money(totals.additionalCharge)}
          </Text>
        </View>
      )}

      {/* Round-off Value — only if non-zero (can be negative) */}
      {hasNonZero(totals.roundOff) && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Round-off Value:</Text>
          <Text style={styles.totalValue}>
            {money(totals.roundOff)}
          </Text>
        </View>
      )}

      {/* Grand Total — always show */}
      <View style={styles.grandTotal}>
        <Text style={styles.grandTotalText}>Grand Total:</Text>
        <Text style={styles.grandTotalText}>
          ₹{money(totals.grandTotal)}
        </Text>
      </View>
    </>
  );
};

export default ReceiptTotals;