import { businessNow } from '../../utils/serverClock';
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  ActivityIndicator,
  Platform,
} from '../native';
import {  SafeAreaView, useSafeAreaInsets  } from '../browser'
import { AsyncStorage } from '../browser'
import { CustomHeader } from '../browser'
import { CustomToast } from '../browser'   // ✅ your toast
import { Fonts } from '../browser'
import {  rS, rV  } from '../browser'
import {  responsiveFontSize  } from '../browser'
import { BILL_FORMATS, RECEIPT_SAMPLES, resolveBillFormat } from '../data/receiptSamples';
import Receipt from '../components/ReceptScreens/Receipt';
import A5Invoice from '../components/A5Invoice';
import {  useNavigation  } from '../browser'
import { useSelector } from 'react-redux';
import {HelperModule} from '../browser'
import ApiServices from '../../api/apiServices'
const SELECTED_BILL_FORMAT_KEY = '@selected_bill_format';

// ─────────────────────────────────────────────────────────────
// Thumbnail
// ─────────────────────────────────────────────────────────────
const BillThumbnail = ({ selected }) => (
  <View style={styles.thumbnailWrapper}>
    <View style={[styles.thumbnail, selected && styles.selectedThumbnail]}>
      <View style={styles.thumbnailTopLine} />
      <View style={styles.thumbnailTopLineSecond} />
      <View style={styles.thumbnailGreySmall} />
      <View style={styles.thumbnailGreyLarge} />
      <View style={styles.thumbnailBottomRow}>
        <View style={styles.thumbnailBottomLineLeft} />
        <View style={styles.thumbnailBottomRight}>
          <View style={styles.thumbnailBottomLineRight} />
          <View style={styles.thumbnailBottomLineRightSmall} />
        </View>
      </View>
    </View>
  </View>
);

// ─────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────
const BillFormats = () => {
  const [selectedId, setSelectedId] = useState(null);
  const [appliedId, setAppliedId] = useState(null);
  const [applying, setApplying] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [previewStore, setPreviewStore] = useState(null);
  const [previewProducts, setPreviewProducts] = useState([]);

  // ✅ CustomToast state
  const [toast, setToast] = useState({
    visible: false,
    type: 'success',
    title: '',
    message: '',
  });

  const showToast = useCallback((type, title, message) => {
    setToast({ visible: true, type, title, message });
  }, []);

  const hideToast = useCallback(() => {
    setToast((prev) => ({ ...prev, visible: false }));
  }, []);

  const { width } = useWindowDimensions();
  const navigation = useNavigation();
  const { getMethod, postMethod } = HelperModule();
  const insets = useSafeAreaInsets();
  const user = useSelector(state => state.auth.user);

  const isSmallScreen = width < 700;
  const LEFT_COL_WIDTH = isSmallScreen
    ? Math.min(rS(240), width * 0.40)
    : Math.min(rS(290), width * 0.33);

  const rightScrollRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const loadBusinessPreview = async () => {
      const [profileResult, productsResult] = await Promise.allSettled([
        getMethod(ApiServices.zenxposGetProfile),
        postMethod(ApiServices.zenxposGetProducts, {
          searchStr: '',
          categoryId: '',
          subCategoryId: '',
          brandId: '',
          colourId: '',
          sizeId: '',
          taxId: '',
          status: 1,
          page: 1,
        }),
      ]);

      if (cancelled) return;

      if (profileResult.status === 'fulfilled' && profileResult.value?.success) {
        const profile = profileResult.value.data || {};
        const addressLine2 = [profile.city, profile.stateName, profile.pincode]
          .filter(Boolean)
          .join(', ');
        setPreviewStore({
          name: profile.businessName || user?.businessName || '',
          contact: profile.mobile || user?.mobile || '',
          gstNo: profile.gstNumber || '',
          address1: profile.address || '',
          address2: addressLine2,
          logo: profile.logo || user?.logo || '',
        });
      } else {
        setPreviewStore({
          name: user?.businessName || '',
          contact: user?.mobile || '',
          gstNo: user?.gstNumber || '',
          address1: '',
          address2: '',
          logo: user?.logo || '',
        });
      }

      if (productsResult.status === 'fulfilled' && productsResult.value?.success) {
        const products = productsResult.value?.data?.products || [];
        setPreviewProducts(products.slice(0, 5).map((product, index) => {
          const productName = product.productFullName || product.productShortName || product.packSize || 'Product';
          const packSize = product.packSize && !productName.toLowerCase().includes(String(product.packSize).toLowerCase())
            ? ` - ${product.packSize}`
            : '';
          const rate = Number(product.salePrice || product.mrp || 0);
          return {
            id: product.variantId || `${product.productId || 'product'}-${index + 1}`,
            name: `${productName}${packSize}`,
            hsn: product.hsnCode || '',
            mrp: Number(product.mrp || rate),
            rate,
            discount: 0,
            qty: 1,
            amount: rate,
            size: product.sizeName || '-',
            colour: product.colourName || '-',
          };
        }));
      }
    };

    loadBusinessPreview().catch(error => {
      console.log('Unable to load bill format preview data:', error?.message || error);
    });

    return () => {
      cancelled = true;
    };
  }, [getMethod, postMethod, user?.businessName, user?.mobile, user?.gstNumber, user?.logo]);

  // ── Load previously applied format ──
  useEffect(() => {
    let cancelled = false;

    const loadSelectedBillFormat = async () => {
      try {
        const res = await getMethod(ApiServices.zenxposGetBillingSettings);

        if (
          !cancelled &&
          res?.success &&
          res?.data?.billFormatNumber
        ) {
          const serverId = String(res.data.billFormatNumber).trim();
          const exists = BILL_FORMATS.some((f) => f.id === serverId);

          if (exists) {
            setSelectedId(serverId);
            setAppliedId(serverId);
            await AsyncStorage.setItem(SELECTED_BILL_FORMAT_KEY, serverId);
            if (!cancelled) setLoadingInitial(false);
            return;
          }
        }

        const savedId = await AsyncStorage.getItem(SELECTED_BILL_FORMAT_KEY);
        const savedIdIsValid = BILL_FORMATS.some((f) => f.id === savedId);
        const fallbackId = savedIdIsValid ? savedId : 'BF003';
        if (!savedIdIsValid) {
          await AsyncStorage.setItem(SELECTED_BILL_FORMAT_KEY, fallbackId);
        }
        if (!cancelled) {
          setSelectedId(fallbackId);
          setAppliedId(fallbackId);
        }
      } catch (error) {
        console.log('Error loading bill format:', error);

        try {
          const savedId = await AsyncStorage.getItem(SELECTED_BILL_FORMAT_KEY);
          const savedIdIsValid = BILL_FORMATS.some((f) => f.id === savedId);
          const fallbackId = savedIdIsValid ? savedId : 'BF003';
          if (!savedIdIsValid) {
            await AsyncStorage.setItem(SELECTED_BILL_FORMAT_KEY, fallbackId);
          }
          if (!cancelled) {
            setSelectedId(fallbackId);
            setAppliedId(fallbackId);
          }
        } catch (e) {
          console.log('Local fallback failed:', e);
          if (!cancelled) {
            setSelectedId('BF003');
            setAppliedId('BF003');
          }
        }
      } finally {
        if (!cancelled) setLoadingInitial(false);
      }
    };

    loadSelectedBillFormat();

    return () => {
      cancelled = true;
    };
  }, [getMethod]);

  // ── Auto scroll right preview to top when selection changes ──
  useEffect(() => {
    requestAnimationFrame(() => {
      rightScrollRef.current?.scrollTo({ y: 0, animated: false });
    });
  }, [selectedId]);

  // ── User taps a format card ──
  const handleFormatSelect = (id) => {
    if (applying) return;
    setSelectedId(id);
  };

  // ── Apply Bill Format ──
  const handleApplyBillFormat = async () => {
    if (applying) return;

    // ✅ Guard: nothing selected
    if (!selectedId) {
      showToast(
        'failed',
        'No Format Selected',
        'Please select a bill format first.'
      );
      return;
    }

    try {
      setApplying(true);

      // 1. Save locally first
      await AsyncStorage.setItem(
        SELECTED_BILL_FORMAT_KEY,
        String(selectedId)
      );
      setAppliedId(String(selectedId));

      // 2. Fetch current billing settings
      const getRes = await getMethod(ApiServices.zenxposGetBillingSettings);

      if (getRes?.success) {
        const current = getRes.data || {};

        // 3. Build sanitized payload
        const payload = {
          billPrefix: current.billPrefix ?? '',
          billCaption: current.billCaption ?? '',
          paymentModeId: current.paymentModeId ?? 0,
          billFormatNumber: selectedId,
          refundDays: current.refundDays ?? '',
          discountOnDiscountedItems: current.discountOnDiscountedItems ?? 0,
          companyLogoOnBills: current.companyLogoOnBills ?? 0,
          confirmationToPrintBill: current.confirmationToPrintBill ?? 0,
          askSalesmanCode: current.askSalesmanCode ?? 0,
          happyHours: current.happyHours ?? 0,
          askQtyWhileAddingItems: current.askQtyWhileAddingItems ?? 0,
          printTokenCategoryWise: current.printTokenCategoryWise ?? 0,
          enableSplitSummary: current.enableSplitSummary ?? 0,
          resetBillNoAfterDayClose: current.resetBillNoAfterDayClose ?? 0,
          qrCodeInBill: current.qrCodeInBill ?? 0,
          exclusiveGstBilling: current.exclusiveGstBilling ?? 0,
          descriptions:
            current.descriptions?.map((item) => ({
              id: item.id ?? '',
              description: item.description ?? '',
            })) ?? [],
        };

        // 4. POST to server
        const postRes = await postMethod(
          ApiServices.zenxposAddBillingSettings,
          payload
        );

        if (postRes?.success) {
          // ✅ success toast
          showToast(
            'success',
            'Success',
            'Bill format applied successfully'
          );
        } else {
          // ✅ server responded but failed
          showToast(
            'failed',
            'Warning',
            postRes?.message || 'Server sync failed, saved locally'
          );
        }
      } else {
        // ✅ server unreachable
        showToast(
          'failed',
          'Warning',
          'Saved locally, but could not reach server'
        );
      }

      // Small delay so user can see the toast, then navigate
      setTimeout(() => {
        navigation.navigate('Dashboard');
      }, 800);
    } catch (error) {
      console.log('Error applying bill format:', error);
      showToast(
        'failed',
        'Error',
        'Something went wrong while applying format'
      );
    } finally {
      setApplying(false);
    }
  };

  // ── Resolve current selected format + sample for preview ──
  const selectedFormat = selectedId
    ? BILL_FORMATS.find((f) => f.id === selectedId) || null
    : null;
  const appliedFormat = appliedId
    ? BILL_FORMATS.find(format => format.id === appliedId) || null
    : null;
  const orderedBillFormats = appliedFormat
    ? [appliedFormat, ...BILL_FORMATS.filter(format => format.id !== appliedId)]
    : BILL_FORMATS;
  const receiptPreviewWidth = Math.min(width - 20, 576);

  const selectedSample = selectedFormat
    ? RECEIPT_SAMPLES.find((s) => s.key === selectedFormat.sampleKey) || null
    : null;
  const previewItems = previewProducts.length
    ? previewProducts
    : [{ id: 1, name: 'Your product', hsn: '', mrp: 0, rate: 0, discount: 0, qty: 1, amount: 0, size: '-', colour: '-' }];
  const previewSubtotal = previewItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const previewBill = {
    ...(selectedSample?.data || {}),
    store: previewStore || {
      name: user?.businessName || '',
      contact: user?.mobile || '',
      gstNo: user?.gstNumber || '',
      address1: '',
      address2: '',
      logo: user?.logo || '',
    },
    billNo: 'PREVIEW',
    date: businessNow().toLocaleDateString('en-IN'),
    customer: {},
    items: previewItems,
    totals: {
      totalItems: previewItems.length,
      totalQty: previewItems.reduce((sum, item) => sum + Number(item.qty || 0), 0),
      subtotal: previewSubtotal,
      discount: 0,
      roundOff: previewSubtotal,
      additionalCharge: 0,
      grandTotal: previewSubtotal,
    },
    payment: { cash: previewSubtotal, upi: 0, card: 0 },
    showLogo: Boolean(previewStore?.logo || user?.logo),
  };
  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.headerContainer}>
        <CustomHeader />
      </View>

      <View style={styles.mainContainer}>
        {/* ============ LEFT PANEL ============ */}
        <View style={[styles.leftPanel, { width: LEFT_COL_WIDTH }]}>
          <View style={styles.leftHeader}>
            <Text style={styles.leftHeaderText} numberOfLines={1}>
              BILL FORMATS ({BILL_FORMATS.length})
            </Text>
          </View>

          <ScrollView
            style={styles.formatScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formatScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {orderedBillFormats.map((item, index) => {
              const selected = selectedId === item.id;
              const componentName = resolveBillFormat(item.id).component;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  disabled={applying || loadingInitial}
                  onPress={() => handleFormatSelect(item.id)}
                  style={[
                    styles.formatItem,
                    selected && styles.selectedFormatItem,
                  ]}
                >
                  <BillThumbnail selected={selected} />

                  <View style={styles.formatInfo}>
                    <Text
                      numberOfLines={2}
                      ellipsizeMode="tail"
                      style={[
                        styles.formatTitle,
                        selected && styles.selectedFormatTitle,
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text style={styles.formatMeta} numberOfLines={1}>
                      Priority {index + 1}  ·  {item.id}  ·  {componentName}
                    </Text>
                    <Text style={styles.formatSize} numberOfLines={1}>
                      {item.size}
                    </Text>
                  </View>

                  {selected && (
                    <View style={styles.checkCircle}>
                      <Text style={styles.checkMark}>✓</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <View style={[
            styles.applyContainer,
            { paddingBottom: rV(5) + insets.bottom },
          ]}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.applyButton,
                (applying || !selectedId) && styles.applyButtonDisabled,
              ]}
              onPress={handleApplyBillFormat}
              disabled={applying || !selectedId}
            >
              {applying ? (
                <View style={styles.applyingRow}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.applyButtonText}>  Applying...</Text>
                </View>
              ) : (
                <Text style={styles.applyButtonText}>Apply Bill Format</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
        {/* ============ RIGHT PANEL ============ */}
        <View style={styles.rightPanel}>
          {loadingInitial ? (
            <View style={styles.emptyPreview}>
              <ActivityIndicator size="large" color='var(--module-link)' />
              <Text style={[styles.emptyPreviewText, { marginTop: rV(10) }]}>
                Loading formats...
              </Text>
            </View>
          ) :

            selectedSample ? (
              <ScrollView
                ref={rightScrollRef}
                style={styles.previewScroll}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.previewScrollContent}
              >
                {selectedFormat && (
                  <View
                    style={[
                      styles.selectedFormatDetails,
                      { width: receiptPreviewWidth },
                    ]}
                  >
                    <View style={styles.selectedFormatDetailsText}>
                      <Text style={styles.selectedFormatEyebrow}>
                        SELECTED BILL FORMAT
                      </Text>
                      <Text style={styles.selectedFormatName}>
                        {selectedFormat.title.replace('\n', ' ')}
                      </Text>
                      <Text style={styles.selectedFormatSize}>
                        Paper size: {selectedFormat.size}
                      </Text>
                    </View>
                    <View style={styles.selectedFormatBadge}>
                      <Text style={styles.selectedFormatBadgeText}>SELECTED</Text>
                    </View>
                  </View>
                )}
                <div data-print-preview style={{display:"contents",colorScheme:"light"}}>
                {selectedSample.type ? (
                  <A5Invoice type={selectedSample.type} bill={previewBill} />
                ) : (
                  <Receipt bill={previewBill} />
                )}
                </div>
              </ScrollView>
            ) : (
              <View style={styles.emptyPreview}>
                <Text style={styles.emptyPreviewText}>
                  No preview available
                </Text>
                <Text
                  style={[
                    styles.emptyPreviewText,
                    { fontSize: 12, marginTop: rV(6), color: 'var(--muted-color)' },
                  ]}
                >
                  Select a bill format to preview
                </Text>
              </View>
            )}
        </View>
      </View>

      {/* ✅ CustomToast rendered on top of everything */}
      <CustomToast
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onHide={hideToast}
        duration={3000}
        position="top-right"
      />
    </SafeAreaView>
  );
};

export default BillFormats;

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'var(--module-field)' },
  headerContainer: {
    width: '100%',
    backgroundColor: 'var(--dropdown-bg)',
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
  },
  mainContainer: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  leftPanel: {
    marginLeft: rS(16),
    marginTop: rV(10),
    marginBottom: rV(10),
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 8,
    minHeight: 0,
    flexDirection: 'column',
    shadowColor: '#FFFF',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 0.8,
  },
  leftHeader: {
    height: 40,
    backgroundColor: 'var(--border-color)',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  leftHeaderText: {
    fontSize: 15,
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeBold,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  formatScroll: { flex: 1, minHeight: 0 },
  formatScrollContent: { paddingBottom: rV(8) },
  formatItem: {
    minHeight: rS(20),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rS(10),
    paddingVertical: rV(5),
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
  },
  selectedFormatItem: { backgroundColor: 'var(--module-selected)' },
  thumbnailWrapper: {
    width: rS(60),
    height: rV(70),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rS(4),
  },
  thumbnail: {
    width: rS(48),
    height: rV(68),
    backgroundColor: 'var(--dropdown-bg)',
    paddingHorizontal: rS(4),
    paddingTop: rV(9),
    paddingBottom: rV(8),
    elevation: 0.5,
    borderWidth: 0,
  },
  selectedThumbnail: { backgroundColor: 'rgb(255,255,255)' },
  thumbnailTopLine: {
    width: '100%',
    height: rV(2),
    backgroundColor: 'var(--border-color)',
    marginBottom: rV(2),
  },
  thumbnailTopLineSecond: {
    width: '100%',
    height: rV(2.5),
    backgroundColor: 'var(--border-color)',
    marginBottom: rV(3),
  },
  thumbnailGreySmall: {
    width: '100%',
    height: rV(6),
    backgroundColor: 'var(--border-color)',
    marginBottom: rV(5),
  },
  thumbnailGreyLarge: {
    width: '100%',
    height: rV(19),
    backgroundColor: 'var(--border-color)',
    marginBottom: rV(5),
  },
  thumbnailBottomRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  thumbnailBottomLineLeft: {
    width: '45%',
    height: rV(3),
    backgroundColor: 'var(--border-color)',
  },
  thumbnailBottomRight: { width: '45%', alignItems: 'flex-end' },
  thumbnailBottomLineRight: {
    width: '100%',
    height: rV(2),
    backgroundColor: 'var(--border-color)',
    marginBottom: rV(5),
  },
  thumbnailBottomLineRightSmall: {
    width: '65%',
    height: rV(2),
    backgroundColor: 'var(--border-color)',
  },
  formatInfo: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  formatTitle: {
    fontSize: responsiveFontSize(1),
    lineHeight: 18,
    color: 'var(--text-color)',
    fontWeight: '400',
    fontFamily: Fonts.FigtreeRegular,
    marginBottom: rV(4),
    flexShrink: 1,
  },
  selectedFormatTitle: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    fontWeight: '400',
    fontSize: responsiveFontSize(1),
  },
  formatSize: {
    fontSize: 12,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  formatMeta: {
    color: 'var(--muted-color)',
    fontSize: 9,
    marginTop: 2,
    fontFamily: Fonts.FigtreeRegular,
  },
  applyContainer: {
    paddingHorizontal: rS(12),
    paddingTop: rV(10),
    paddingBottom: rV(12),
    backgroundColor: 'var(--dropdown-bg)',
    borderTopWidth: 1,
    borderTopColor: 'var(--border-color)',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  applyButton: {
    height: 44,
    backgroundColor: 'var(--blue)',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyButtonDisabled: {
    backgroundColor: 'var(--blue)',
    opacity: 0.85,
  },
  applyingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    fontFamily: Fonts.FigtreeMedium,
  },
  rightPanel: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'var(--module-field)',
    marginTop: rV(10),
    marginBottom: rV(12),
  },
  previewToolbar: {
    minHeight: 48,
    paddingHorizontal: rS(18),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewTitle: { color: 'var(--module-link)', fontFamily: Fonts.FigtreeSemiBold, fontSize: 14 },
  previewTabs: { flexDirection: 'row', backgroundColor: 'var(--module-field)', borderRadius: 7, padding: 3 },
  previewTab: { paddingHorizontal: rS(12), paddingVertical: rV(5), borderRadius: 5 },
  previewTabActive: { backgroundColor: 'var(--blue)' },
  previewTabText: { color: 'var(--muted-color)', fontSize: 12, fontFamily: Fonts.FigtreeMedium },
  previewTabTextActive: { color: '#FFFFFF' },
  prnPreviewContent: { alignItems: 'center', padding: rS(16) },
  prnHint: { color: 'var(--muted-color)', fontSize: 12, marginBottom: rV(10), textAlign: 'center' },
  prnPaper: { width: '72%', maxWidth: 520, backgroundColor: 'var(--dropdown-bg)', padding: rS(20), borderWidth: 1, borderColor: 'var(--border-color)', borderRadius: 3 },
  prnText: { color: 'var(--text-color)', fontSize: 12, lineHeight: 17, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  previewScroll: { flex: 1 },
  previewScrollContent: { alignItems: 'center', paddingBottom: rV(12) },
  selectedFormatDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 10,
    paddingHorizontal: rS(14),
    paddingVertical: rV(11),
    marginTop: rV(5),
    marginBottom: rV(5),
  },
  selectedFormatDetailsText: { flex: 1, paddingRight: rS(8) },
  selectedFormatEyebrow: {
    color: 'var(--muted-color)',
    fontSize: 10,
    letterSpacing: 0.5,
    fontFamily: Fonts.FigtreeSemiBold,
  },
  selectedFormatName: {
    color: 'var(--module-link)',
    fontSize: 15,
    marginTop: rV(3),
    fontFamily: Fonts.FigtreeBold,
  },
  selectedFormatSize: {
    color: 'var(--muted-color)',
    fontSize: 11,
    marginTop: rV(2),
    fontFamily: Fonts.FigtreeRegular,
  },
  selectedFormatBadge: {
    backgroundColor: 'var(--module-field)',
    borderRadius: 20,
    paddingHorizontal: rS(10),
    paddingVertical: rV(5),
  },
  selectedFormatBadgeText: {
    color: 'var(--module-success)',
    fontSize: 9,
    fontFamily: Fonts.FigtreeBold,
  },
  emptyPreview: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPreviewText: {
    fontSize: 14,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'var(--blue)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: rS(5),
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.FigtreeBold,
    fontWeight: '700',
  },
});
