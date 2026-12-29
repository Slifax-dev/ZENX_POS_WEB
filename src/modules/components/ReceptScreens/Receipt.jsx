
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from '../../native';

import ReceiptHeader from './ReceiptHeader';
import ReceiptItems from './ReceiptItems';
import ReceiptTotals from './ReceiptTotals';
import PaymentSummary from './PaymentSummary';
import GstSummary from './GstSummary';
import ReceiptFooters from './ReceiptFooters';
import {  rV  } from '../../browser'
import { 
  responsiveHeight,
  responsiveWidth,
 } from '../../browser'
import { Fonts } from '../../browser'

/* =========================================================
   PRINT MODE HELPERS
   Thermal printer = black & white only.
   Screen styles ni print styles ga marchedi.
========================================================= */

// const PRINT_FONT_BOOST = 1.6;
const PRINT_FONT_BOOST = 1.4;



const LIGHT_BORDERS = [
  '#f2f2f2',
  '#f0f0f0',
  '#e5e5e5',
  '#555555',
  '#777777',
  '#999999',
];


const LINE_GAP = 4;

const toPrintStyles = raw => {
  const out = {};

  Object.keys(raw).forEach(key => {
    const s = { ...raw[key] };

    // Bold only what the receipt design marks as bold; the rest prints normal.
    if (s.fontSize) {
      const bold =
        Number(s.fontWeight) >= 600 ||
        s.fontFamily === Fonts.FigtreeBold ||
        s.fontFamily === Fonts.FigtreeSemiBold;
      s.fontWeight = bold ? '700' : '400';
    }

    // Black text
    if (s.color) {
      s.color = '#000000';
    }

    // Dark borders
    ['borderColor', 'borderTopColor', 'borderBottomColor'].forEach(k => {
      if (
        s[k] &&
        LIGHT_BORDERS.includes(String(s[k]).toLowerCase())
      ) {
        s[k] = '#000000';
      }
    });

    out[key] = s;
  });

  // ==========================================
  // GRAND TOTAL
  // ==========================================

  if (out.grandTotal) {
    out.grandTotal.borderTopWidth = 1;
    out.grandTotal.borderBottomWidth = 1;
    out.grandTotal.borderTopColor = '#000000';
    out.grandTotal.borderBottomColor = '#000000';
  }

  // ==========================================
  // ITEM HEADERS
  // ==========================================

  [
    // 'retailHeader',
    'textileHeader',
    'gstItemHeader',
    'plainHeader',
    'qrHeader',
    'noTaxHeader',
    'retailHeaderBottom',
    'rBillHeader',
  ].forEach(key => {
    if (out[key]) {
      out[key].borderBottomWidth = 1;
      out[key].borderBottomColor = '#000000';
    }
  });

  // Breathing room between the printed rules and the text around them.
  const space = (s, side) => {
    s['padding' + side] =
      (s['padding' + side] ?? s.paddingVertical ?? s.padding ?? 0) + LINE_GAP;
  };
  Object.entries(out).forEach(([key, s]) => {
    if (key === 'line' || key === 'line_summary') {
      s.marginVertical = (s.marginVertical || 0) + LINE_GAP;
    } else if (/TitleRow/.test(key)) {
      s.marginVertical = (s.marginVertical || 0) + LINE_GAP / 2;
    } else {
      if (s.borderTopWidth && key !== 'dashedLine' && !/DashedLine|duplicate/i.test(key)) space(s, 'Top');
      if (s.borderBottomWidth) space(s, 'Bottom');
    }
  });

  // Prevent double line
  if (out.retailHeaderBottom) {
    out.retailHeaderBottom.borderTopWidth = 0;
  }

  return out;
};


const Receipt = ({ bill, printerWidth = null, printMode = false, textScale = 1 }) => {
  const { width: screenWidth } = useWindowDimensions();

  const receiptWidth = printerWidth
    ? printerWidth
    : Math.min(screenWidth - 20, 576);

  const scale = receiptWidth / 576;
  const boost = printMode ? PRINT_FONT_BOOST * textScale : 1;

  const sizes = {
    storeName: Math.max(15, 23 * scale) * boost,
    contact: Math.max(9, 14 * scale) * boost,
    address: Math.max(9, 14 * scale) * boost,
    invoiceTitle: Math.max(15, 20 * scale) * boost,
    normal: Math.max(10, 15 * scale) * boost,
    small: Math.max(8, 13 * scale) * boost,
    itemName: Math.max(10, 15 * scale) * boost,
    itemValue: Math.max(8, 14 * scale) * boost,
    section: Math.max(11, 16 * scale) * boost,
    // grandTotal: Math.max(15, 23 * scale) * boost,
    // grandTotal: Math.max(15, 23 * scale) * (printMode ? 0.75 : 1),
    // grandTotal: Math.max(15, 23 * scale) * (printMode ? 0.82 : 1),
    grandTotal: printMode ? Math.max(13, 20 * scale) * boost : Math.max(15, 23 * scale) * boost,
    footer: printMode ? Math.max(8, 16 * scale) * boost : Math.max(10, 18 * scale) * boost,
  };

  const styles = createStyles(receiptWidth, sizes, printMode);

  if (!bill) {
    return (
      <View style={styles.emptyContainer}>
        <Text>No receipt data</Text>
      </View>
    );
  }

  const body = (
    <View style={styles.receipt}>
      <View
        style={{
          width: '100%',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ReceiptHeader bill={bill} styles={styles} />
      </View>

      <View style={styles.invoiceTitleRow}>
        <View style={styles.dashedLine} />
        <Text style={styles.invoiceTitle}>
          {' '}
          {bill?.billCaption?.trim() ? bill.billCaption : 'TAX INVOICE'}
        </Text>
        <View style={styles.dashedLine} />
      </View>

      <View style={styles.line} />

      <View style={styles.billInfoRow}>
        <Text style={styles.normalText}>
          {' '}
          Bill.No:{' '}
          {bill?.billPrefix
            ? `${bill.billPrefix}${bill.billNo}`
            : bill?.billNo || ''}
        </Text>
        <Text style={styles.normalText}>
          Date: {bill.date}
          {/* , {bill.time} */}
        </Text>
      </View>

      <View style={styles.line} />

      {/* =========================================================
          CUSTOMER INFO
          - Shows ONLY when bill.customer exists AND has at least
            one non-empty field (name / phone / taxNo)
          - If no customer was selected during billing, this entire
            block is skipped (nothing rendered)
      ========================================================= */}
      {(() => {
        const customerName = bill?.customer?.name?.trim?.() || '';
        const customerPhone = bill?.customer?.phone?.trim?.() || '';
        const customerTaxNo = bill?.customer?.taxNo?.trim?.() || '';

        const hasCustomerInfo =
          customerName !== '' ||
          customerPhone !== '' ||
          customerTaxNo !== '';

        // No customer → don't render anything
        if (!hasCustomerInfo) {
          return null;
        }

        const isNewRetailVariant =
          bill.variant === 'plainRetail' ||
          bill.variant === 'retailQr' ||
          bill.variant === 'retailNoTax' ||
          bill.variant === 'retailGst';

        return (
          <>
            {isNewRetailVariant ? (
              <View style={styles.customerTitleRowCenter}>
                <View style={styles.customerDashedLineCenter} />
                <Text style={styles.customerTitleCenter}>CUSTOMER INFO</Text>
                <View style={styles.customerDashedLineCenter} />
              </View>
            ) : (
              <View style={styles.customerTitleRow}>
                <Text style={styles.customerTitle}>CUSTOMER INFO</Text>
                <View style={styles.customerDashedLine} />
              </View>
            )}

            {customerName !== '' && (
              <Text style={styles.normalText}>{customerName}</Text>
            )}

            {customerPhone !== '' && (
              <Text style={styles.normalText}>
                {customerPhone.length >= 7
                  ? `${customerPhone.slice(0, 4)}***${customerPhone.slice(-3)}`
                  : customerPhone}
              </Text>
            )}

            {customerTaxNo !== '' && (
              <Text style={styles.normalText}>{customerTaxNo}</Text>
            )}

            <View style={styles.line} />
          </>
        );
      })()}

      <ReceiptItems bill={bill} styles={styles} />

      <ReceiptTotals totals={bill.totals} styles={styles} />

      <PaymentSummary payment={bill.payment} styles={styles} />

      {(bill.gstMode === 'summary' || bill.gstMode === 'itemBreakup') &&
        bill.gst && <GstSummary gst={bill.gst} styles={styles} />}

      <ReceiptFooters bill={bill} styles={styles} scale={scale} />
    </View>
  );

  // PRINT MODE
  if (printMode) {
    return (
      <View
        collapsable={false}
        style={{ width: receiptWidth, backgroundColor: '#FFFFFF' }}
      >
        {body}
      </View>
    );
  }

  // SCREEN MODE (modal preview)
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.screenContent}
      showsVerticalScrollIndicator={false}
    >
      {body}
    </ScrollView>
  );
};

const createStyles = (width, sizes, printMode = false) => {
  const padding = printMode ? width * 0 : width * 0.02;
  const PRINT_SAFE_RIGHT = printMode ? 10 : 0;   // tune this number
  const HSN_RIGHT_WIDTH = '22%';

  // ============================================================
  // PRINT-ONLY SPACING - EXTRA COMPACT
  // SCREEN VALUES ARE UNCHANGED
  // ============================================================

  const receiptTopPadding = printMode ? 3 : 15;
  const receiptBottomPadding = printMode ? 3 : 20;

  const invoiceTitleMarginVertical = printMode
    ? 2
    : responsiveHeight(1);

  const invoiceTitleHorizontalMargin = printMode
    ? 5
    : responsiveHeight(2);

  const lineMarginVertical = printMode ? 2 : 9;
  const customerBottomMargin = printMode ? 2 : 7;

  const retailHeaderTopPadding = printMode ? 2 : 10;
  const retailHeaderBottomPadding = printMode ? 2 : 6;
  const retailHeaderLastPadding = printMode ? 2 : 10;

  const textileHeaderTopPadding = printMode ? 2 : 10;
  const textileHeaderBottomPadding = printMode ? 2 : 10;
  const textileHeaderRowMargin = printMode ? 1 : 6;

  const itemPaddingVertical = printMode ? 2 : 8;
  const itemBottomMarginTop = printMode ? 1 : 6;

  const totalMarginVertical = printMode ? 1 : 4;

  const grandTotalPaddingVertical = printMode ? 4 : 10;
  const grandTotalMarginTop = printMode ? 2 : 7;

  const paymentMarginTop = printMode
    ? 3
    : responsiveHeight(2);

  const paymentTitleMarginBottom = printMode ? 2 : 5;
  const paymentRowMarginVertical = printMode ? 1 : 4;
  const gstSummaryMarginVertical = printMode ? 0 : 3;
  const gstHeaderTopPadding = printMode ? 2 : 10;
  const gstHeaderBottomPadding = printMode ? 2 : 10;
  const gstHeaderRowMarginTop = printMode ? 1 : 5;
  const gstItemPaddingVertical = printMode ? 2 : 8;
  const gstItemRowMarginTop = printMode ? 1 : 5;

  const savedMarginVertical = printMode ? 1 : 5;
  const qrMarginVertical = printMode ? 5 : 15;
  const qrTextMarginBottom = printMode ? 3 : 10;

  const thankYouMarginVertical = printMode
    ? 2
    : rV(6);

  const duplicateMarginTop = printMode ? 5 : 25;
  const duplicateMarginBottom = printMode ? 2 : 5;

  const plainHeaderTopPadding = printMode ? 2 : 10;
  const plainHeaderBottomPadding = printMode ? 2 : 8;
  const plainItemPaddingVertical = printMode ? 2 : 10;

  const qrHeaderTopPadding = printMode ? 2 : 10;
  const qrHeaderBottomPadding = printMode ? 2 : 8;
  const qrItemPaddingVertical = printMode ? 2 : 10;

  const noTaxHeaderTopPadding = printMode ? 2 : 10;
  const noTaxHeaderBottomPadding = printMode ? 2 : 8;
  const noTaxItemPaddingVertical = printMode ? 2 : 10;

  const rBillHeaderTopPadding = printMode ? 2 : 10;
  const rBillHeaderBottomPadding = printMode ? 2 : 8;
  const rBillItemPaddingVertical = printMode ? 2 : 10;
  const raw = {
    screen: {
      flex: 1,
      backgroundColor: '#ffff',
    },

    screenContent: {
      alignItems: 'center',
      paddingVertical: 10,
    },

    emptyContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    receipt: {
      // width: width,
      width: width - PRINT_SAFE_RIGHT,   // was: width
      backgroundColor: '#ffffff',
      paddingHorizontal: padding,

      // PRINT: 5
      // SCREEN: 15
      paddingTop: receiptTopPadding,

      // PRINT: 5
      // SCREEN: 20
      paddingBottom: receiptBottomPadding,
    },

    header: {
      alignItems: 'center',
    },

    logo: {
      width: width * 0.4,
      height: width * 0.2,
      marginBottom: 4,
    },

    storeInfo: {
      width: '100%',
    },

    storeName: {
      fontSize: sizes.storeName,
      fontFamily: Fonts.FigtreeBold,
      color: '#111111',
      // textAlign: 'center',
      marginBottom: printMode ? 1 : 5,
    },

    storenamemiddle: {
      width: "100%", alignItems: "center"
    },
    contactRow: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', },
    contactText: { fontSize: sizes.contact, fontFamily: Fonts.FigtreeRegular, color: '#222222', marginRight: 5, textAlign: "center" },
    separatorContainer: { justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch', marginHorizontal: 3, }, separatorText: { fontSize: printMode ? sizes.contact * 0.80 : sizes.contact, fontFamily: Fonts.FigtreeRegular, color: '#222222', includeFontPadding: false, },
    gstText: { fontSize: printMode ? sizes.contact * 0.80 : sizes.contact, fontFamily: Fonts.FigtreeRegular, color: '#222222', textAlign: 'left', },
    addressContainer: { alignItems: 'center' },
    address: {
      fontSize: sizes.address,
      fontFamily: Fonts.FigtreeRegular,
      textAlign: 'center',
      color: '#222222',

      // IMPORTANT:
      // Reduces line-to-line spacing ONLY in print.
      lineHeight: printMode
        ? sizes.address * 1.1
        : sizes.address * 1.5,
    },

    invoiceTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: invoiceTitleMarginVertical,
    },

    invoiceTitle: {
      fontSize: sizes.invoiceTitle,
      fontFamily: Fonts.FigtreeBold,
      color: '#111111',
      marginHorizontal: invoiceTitleHorizontalMargin,
    },

    dashedLine: {
      flex: 1,
      borderTopWidth: 1,
      borderStyle: 'dashed',
      borderColor: '#555555',
    },

    billInfoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },

    normalText: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      marginBottom: 1,
    },
    line: {
      borderBottomWidth: 1.4,
      borderBottomColor: '#f2f2f2',
      // PRINT: 4
      // SCREEN: 9
      marginVertical: lineMarginVertical,
    },

    line_summary: {
      borderBottomWidth: 0.5,
      borderBottomColor: '#000000',
      marginVertical: printMode ? 2 : 9,
    },

    customerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: customerBottomMargin,
    },

    customerTitle: {
      fontSize: sizes.section,
      fontFamily: Fonts.FigtreeSemiBold,
      fontWeight: '600',
      color: '#111111',
    },

    customerDashedLine: {
      flex: 1,
      borderTopWidth: 1,
      borderStyle: 'dashed',
      borderColor: '#777777',
      marginLeft: 10,
    },

    // ============================================================
    // RETAIL HEADER
    // ============================================================

    retailHeader: {
      flexDirection: 'row',
      backgroundColor: '#EDEDED',
      paddingHorizontal: printMode ? 0 : 10,
      paddingTop: retailHeaderTopPadding,
      paddingBottom: retailHeaderBottomPadding,
    },

    retailHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    retailHeaderHsn: {
      width: HSN_RIGHT_WIDTH,
      textAlign: 'right',
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    retailHeaderBottom: {
      flexDirection: 'row',
      backgroundColor: '#EDEDED',
      paddingHorizontal: printMode ? 0 : 10,
      paddingBottom: retailHeaderLastPadding,
    },

    // ============================================================
    // TEXTILE
    // ============================================================

    textileHeader: {
      backgroundColor: '#eeeeee',
      paddingHorizontal: 10,
      paddingTop: textileHeaderTopPadding,
      paddingBottom: textileHeaderBottomPadding,
    },

    textileHeaderTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: textileHeaderRowMargin,
    },

    textileHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    textileHeaderSize: {
      width: '20%',
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    textileHeaderColour: {
      width: '20%',
      textAlign: 'right',
      paddingRight: responsiveWidth(1),
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    textileHeaderBottom: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    headerCell: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    headerCellRight: {
      flex: 1,
      textAlign: 'right',
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    // ============================================================
    // ITEMS
    // ============================================================

    retailItem: {
      paddingHorizontal: printMode ? 0 : 10,

      // PRINT: 4
      // SCREEN: 8
      paddingVertical: itemPaddingVertical,

      borderBottomWidth: 1,
      borderBottomColor: '#f0f0f0',
    },

    textileItem: {
      paddingHorizontal: 10,
      paddingVertical: itemPaddingVertical,
      borderBottomWidth: 1,
      borderBottomColor: '#f0f0f0',
    },

    retailTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    textileTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    itemName: {
      flex: 1,
      fontSize: printMode ? sizes.small : sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
      paddingRight: 5,
    },

    hsn: {
      width: HSN_RIGHT_WIDTH,
      textAlign: 'right',
      fontFamily: Fonts.FigtreeRegular,
      fontSize: printMode ? sizes.small : sizes.itemName,
      color: '#111111',
    },

    size: {
      width: '20%',
      textAlign: 'left',
      fontSize: printMode ? sizes.small : sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    colour: {
      width: '20%',
      textAlign: 'right',
      fontSize: printMode ? sizes.small : sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    itemBottomRow: {
      flexDirection: 'row',
      alignItems: 'center',

      // PRINT: 2
      // SCREEN: 6
      marginTop: itemBottomMarginTop,
    },

    itemCell: {
      flex: 1,
      fontSize: printMode ? sizes.small : sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
    },

    itemAmount: {
      flex: 1,
      textAlign: 'right',
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    // ============================================================
    // TOTALS
    // ============================================================

    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',

      // PRINT: 2
      // SCREEN: 4
      marginVertical: totalMarginVertical,
    },

    totalLabel: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    totalValue: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    grandTotal: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: '#ededed',
      paddingHorizontal: printMode ? 0 : 12,
      // PRINT: 6
      // SCREEN: 10
      paddingVertical: grandTotalPaddingVertical,
      // PRINT: 4
      // SCREEN: 7
      marginTop: grandTotalMarginTop,
    },

    grandTotalText: {
      fontSize: sizes.grandTotal,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    // ============================================================
    // PAYMENT
    // ============================================================

    paymentTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      // PRINT: 6
      // SCREEN: responsiveHeight(2)
      marginTop: paymentMarginTop,
      marginBottom: paymentTitleMarginBottom,
    },

    paymentTitle: {
      fontSize: sizes.section,
      fontFamily: Fonts.FigtreeSemiBold,
      fontWeight: '600',
      color: '#111111',
    },

    paymentDashedLine: {
      flex: 1,
      borderTopWidth: 1,
      borderStyle: 'dashed',
      borderColor: '#777777',
      marginLeft: 10,
    },

    paymentRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',

      // PRINT: 2
      // SCREEN: 4
      marginVertical: paymentRowMarginVertical,
    },

    paymentLabel: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    paymentValue: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    // ============================================================
    // GST
    // ============================================================

    gstSummaryContainer: {
      width: '100%',
    },

    gstSummaryRow: {
      flexDirection: 'row',
      alignItems: 'center',

      // PRINT: 1
      // SCREEN: 3
      marginVertical: gstSummaryMarginVertical,
    },

    gstSummaryCell: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeSemiBold,
      color: '#111111',
      fontWeight: '600',
      textAlign: 'center',
      letterSpacing: 0.3,
    },

    gstSummaryCell_Value: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeRegular,
      color: '#000000',
      textAlign: 'center',
    },

    gstItemHeader: {
      width: '100%',
      backgroundColor: '#eeeeee',
      paddingHorizontal: printMode ? 0 : 10,
      paddingTop: gstHeaderTopPadding,
      paddingBottom: gstHeaderBottomPadding,
    },

    gstHeaderRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: gstHeaderRowMarginTop,
    },

    gstHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    gstHeaderHsn: {
      width: HSN_RIGHT_WIDTH,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'right',
    },

    gstHeaderCell: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    gstHeaderCellRight: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'right',
    },

    gstItem: {
      width: '100%',
      paddingHorizontal: 10,

      // PRINT: 4
      // SCREEN: 8
      paddingVertical: gstItemPaddingVertical,

      borderBottomWidth: 1,
      borderBottomColor: '#f0f0f0',
    },

    gstItemRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',

      // PRINT: 2
      // SCREEN: 5
      marginTop: gstItemRowMarginTop,
    },

    gstItemName: {
      flex: 1,
      fontSize: sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
    },

    gstItemHsn: {
      width: HSN_RIGHT_WIDTH,
      fontSize: sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    gstItemCell: {
      flex: 1,
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
    },

    gstItemCellRight: {
      flex: 1,
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    // ============================================================
    // SAVED / QR / FOOTER
    // ============================================================

    savedRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginVertical: savedMarginVertical,
    },

    savedText: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeSemiBold,
      fontWeight: '600',
      color: '#111111',
    },

    qrContainer: {
      alignItems: 'center',
      justifyContent: 'center',

      // PRINT: 8
      // SCREEN: 15
      marginVertical: qrMarginVertical,

      width: '100%',
    },

    qrText: {
      fontSize: sizes.normal,
      fontFamily: Fonts.FigtreeSemiBold,
      color: '#555555',

      // PRINT: 5
      // SCREEN: 10
      marginBottom: qrTextMarginBottom,

      fontWeight: '600',
    },

    qrImage: {
      width: width * 0.35,
      height: width * 0.35,
    },

    thankYou: {
      textAlign: 'center',
      fontSize: sizes.footer,
      fontFamily: Fonts.FigtreeRegular,
      color: '#838383',

      // PRINT: 3
      // SCREEN: rV(6)
      marginVertical: thankYouMarginVertical,
    },

    barcodeContainer: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      height: printMode ? 0 : responsiveHeight(7),
      overflow: 'hidden',
    },

    barcode: {
      width: '75%',
      resizeMode: 'contain',
    },

    duplicateContainer: {
      flexDirection: 'row',
      alignItems: 'center',

      // PRINT: 10
      // SCREEN: 25
      marginTop: duplicateMarginTop,

      // PRINT: 3
      // SCREEN: 5
      marginBottom: duplicateMarginBottom,
    },

    duplicateLine: {
      flex: 1,
      borderTopWidth: 1,
      borderStyle: 'dashed',
      borderColor: '#999999',
    },

    duplicateText: {
      fontSize: sizes.section,
      fontFamily: Fonts.FigtreeRegular,
      fontWeight: '700',
      color: '#666666',
      marginHorizontal: 12,
    },

    // ============================================================
    // PLAIN RETAIL
    // ============================================================

    plainHeader: {
      flexDirection: 'row',
      backgroundColor: '#EDEDED',
      paddingHorizontal: 10,
      paddingTop: plainHeaderTopPadding,
      paddingBottom: plainHeaderBottomPadding,
    },

    plainHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    plainHeaderCell: {
      textAlign: 'right',
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    plainItem: {
      paddingHorizontal: 10,
      paddingVertical: plainItemPaddingVertical,
      borderBottomWidth: 1,
      borderBottomColor: '#e5e5e5',
    },

    plainRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    plainName: {
      flex: 1,
      fontSize: sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
      paddingRight: 5,
    },

    plainCell: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    plainAmount: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    // ============================================================
    // QR
    // ============================================================

    qrHeader: {
      flexDirection: 'row',
      backgroundColor: '#EDEDED',
      paddingHorizontal: 10,
      paddingTop: qrHeaderTopPadding,
      paddingBottom: qrHeaderBottomPadding,
    },

    qrHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    qrHeaderCell: {
      textAlign: 'right',
      fontSize: printMode ? sizes.small * 1.25 : sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    qrItem: {
      paddingHorizontal: 10,
      paddingVertical: qrItemPaddingVertical,
      borderBottomWidth: 1,
      borderBottomColor: '#e5e5e5',
    },

    qrRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    qrName: {
      flex: 1,
      fontSize: sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
      paddingRight: 5,
    },

    qrCell: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    qrAmount: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    // ============================================================
    // NO TAX
    // ============================================================

    noTaxHeader: {
      flexDirection: 'row',
      backgroundColor: '#EDEDED',
      paddingHorizontal: 10,
      paddingTop: noTaxHeaderTopPadding,
      paddingBottom: noTaxHeaderBottomPadding,
    },

    noTaxHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    noTaxHeaderCell: {
      textAlign: 'right',
      fontSize: printMode ? sizes.small * 1.25 : sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    noTaxItem: {
      paddingHorizontal: 10,
      paddingVertical: noTaxItemPaddingVertical,
      borderBottomWidth: 1,
      borderBottomColor: '#e5e5e5',
    },

    noTaxRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    noTaxName: {
      flex: 1,
      fontSize: sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
      paddingRight: 5,
    },

    noTaxCell: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    noTaxAmount: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    // ============================================================
    // RBILL
    // ============================================================

    rBillHeader: {
      flexDirection: 'row',
      backgroundColor: '#EDEDED',
      paddingHorizontal: 10,
      paddingTop: rBillHeaderTopPadding,
      paddingBottom: rBillHeaderBottomPadding,
    },

    rBillHeaderName: {
      flex: 1,
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
      textAlign: 'left',
    },

    rBillHeaderCell: {
      textAlign: 'right',
      fontSize: sizes.small,
      fontFamily: Fonts.FigtreeBold,
      fontWeight: '700',
      color: '#111111',
    },

    rBillItem: {
      paddingHorizontal: 10,
      paddingVertical: rBillItemPaddingVertical,
      borderBottomWidth: 1,
      borderBottomColor: '#e5e5e5',
    },

    rBillRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    rBillName: {
      flex: 1,
      fontSize: sizes.itemName,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'left',
      paddingRight: 5,
    },

    rBillCell: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
    },

    rBillAmount: {
      fontSize: sizes.itemValue,
      fontFamily: Fonts.FigtreeRegular,
      color: '#111111',
      textAlign: 'right',
    },

    // ============================================================
    // CUSTOMER CENTER
    // ============================================================

    customerTitleRowCenter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',

      // PRINT: 4
      // SCREEN: 7
      marginBottom: customerBottomMargin,
    },

    customerTitleCenter: {
      fontSize: sizes.section,
      fontFamily: Fonts.FigtreeBold,
      color: '#000000',
      marginHorizontal: 10,
    },

    customerDashedLineCenter: {
      flex: 1,
      borderTopWidth: 1,
      borderStyle: 'dashed',
      borderColor: '#777777',
    },
  };

  return StyleSheet.create(printMode ? toPrintStyles(raw) : raw);
};

export default Receipt;