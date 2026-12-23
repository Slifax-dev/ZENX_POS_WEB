import { receiptTaxGroups } from '../../utils/receiptTaxGroups';
import {
  View,
  Text,
} from '../../native';

const money = value => {
  if (
    value === null ||
    value === undefined
  ) {
    return '0.00';
  }

  return Number(value).toFixed(2);
};

const GstSummary = ({
  gst,
  styles,
}) => {

  if (!gst || (Array.isArray(gst) && gst.length === 0)) {
    return null;
  }

  const rows = receiptTaxGroups(gst);
  const totalGst = rows.reduce(
    (sum, row) => sum + Number(row.totalGst ?? row.taxValue ?? 0),
    0,
  );

  return (
    <View style={styles.gstSummaryContainer}>

      <View style={styles.line_summary} />

      {/* HEADER */}

      <View style={styles.gstSummaryRow}>
        <Text style={styles.gstSummaryCell}>
          Tax%
        </Text>
        <Text style={styles.gstSummaryCell}>
          Taxable
        </Text>
        <Text style={styles.gstSummaryCell}>
          SGST
        </Text>
        <Text style={styles.gstSummaryCell}>
          CGST
        </Text>
        <Text style={styles.gstSummaryCell}>
          Tax Value
        </Text>
      </View>

      {rows.map((row, index) => (
        <View
          style={styles.gstSummaryRow}
          key={`${row.hsn || 'tax'}-${row.taxPercent}-${index}`}>
          <Text style={styles.gstSummaryCell_Value}>{row.taxPercent}</Text>
          <Text style={styles.gstSummaryCell_Value}>{money(row.taxable)}</Text>
          <Text style={styles.gstSummaryCell_Value}>{money(row.sgst)}</Text>
          <Text style={styles.gstSummaryCell_Value}>{money(row.cgst)}</Text>
          <Text style={styles.gstSummaryCell_Value}>{money(row.taxValue)}</Text>
        </View>
      ))}

      <View style={styles.line} />

      {/* TOTAL GST */}

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>
          Total GST:
        </Text>
        <Text style={styles.totalValue}>
          {money(totalGst)}
        </Text>
      </View>

    </View>
  );
};

export default GstSummary;
