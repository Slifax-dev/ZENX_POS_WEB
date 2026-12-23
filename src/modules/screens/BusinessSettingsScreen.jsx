import { AsyncStorage } from '../browser'
import { useDispatch } from 'react-redux';
import { clearUser } from '../../redux/authSlice';
import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Modal,
} from '../native';
import {  SafeAreaView  } from '../browser'
import {  widthPercentageToDP as wp  } from '../browser'
import { Icon } from '../browser'

import { CustomHeader } from '../browser'
import LoadingOverlay from '../components/LoadingOverlay';
import {  rS, rV  } from '../browser'
import { Fonts } from '../browser'
import { ImageUploadIcon as ImageUploadIcon } from '../icons'
import ApiServices from '../../api/apiServices'
import {HelperModule} from '../browser'
import {  launchImageLibrary  } from '../browser'
import { Toast } from '../browser'
import { SubscriptionRenewalModal } from '../browser'
import {
  formatLicenseExpiryDate,
  getLicenseDaysRemaining,
} from '../utils/licenseExpiry';

export default function BusinessSettingsScreen({ route, navigation }) {
  const dispatch = useDispatch();
  const { getMethod, postMethod } = HelperModule();
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [renewalVisible, setRenewalVisible] = useState(false);
  const [expiryNotice, setExpiryNotice] = useState(null);
  const [deleteAccountInfoVisible, setDeleteAccountInfoVisible] = useState(false);

  const [businessTypeId, setBusinessTypeId] = useState('');
  const [stateId, setStateId] = useState('');
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    mobile: '',
    email: '',
    businessName: '',
    businessType: '',
    contactPerson: '',
    alternateMobile: '',
    state: '',
    city: '',
    address: '',
    pincode: '',
    websiteUrl: '',
    gstNumber: '',
    gstCode: '',
    panNumber: '',
    fssaiNumber: '',
    upiId: '',
    tradeLicenseNumber: '',
    lastRewenalDate: '',
    expiryDate: '',
  });

  const [logo, setLogo] = useState('');
  const [logoFile, setLogoFile] = useState(null);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getMethod(ApiServices.zenxposGetProfile);

      if (response?.success) {
        const data = response?.data;
        const expiryValue =
          data?.endDate || data?.expiryDate || data?.licenseExpiryDate;
        const expiryDays = getLicenseDaysRemaining(expiryValue);

        setExpiryNotice(
          !route?.params?.openRenewal &&
            expiryDays !== null &&
            expiryDays >= 0 &&
            expiryDays <= 30
            ? { date: expiryValue, daysRemaining: expiryDays }
            : null,
        );

        setBusinessTypeId(data?.businessTypeId ?? '');
        setStateId(data?.stateId ?? '');

        setForm({
          mobile: String(data?.mobile ?? ''),
          email: String(data?.email ?? ''),
          businessName: String(data?.businessName ?? ''),
          businessType: String(data?.businessTypeTitle ?? ''),
          contactPerson: String(data?.contactPerson ?? ''),
          alternateMobile: String(data?.alternateMobile ?? ''),
          state: String(data?.stateName ?? ''),
          city: String(data?.city ?? ''),
          address: String(data?.address ?? ''),
          pincode: String(data?.pincode ?? ''),
          websiteUrl: String(data?.websiteUrl ?? ''),
          gstNumber: String(data?.gstNumber ?? ''),
          gstCode: String(data?.gstCode ?? ''),
          panNumber: String(data?.panNumber ?? ''),
          fssaiNumber: String(data?.fssaiNumber ?? ''),
          upiId: String(data?.upiId ?? ''),
          tradeLicenseNumber: String(data?.tradeLicenseNumber ?? ''),
          lastRewenalDate: String(data?.startDate ?? ''),
          expiryDate: String(data?.endDate ?? ''),
        });

        setLogo(data?.logo ?? '');
      } else {
        Alert.alert(
          'Error',
          response?.message || 'Failed to fetch business profile',
        );
      }
    } catch (error) {
      console.log('FETCH PROFILE ERROR:', error);
      Alert.alert(
        'Error',
        'Something went wrong while fetching business profile',
      );
    } finally {
      setLoading(false);
    }
  }, [getMethod, route?.params?.openRenewal]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const openRenewal = useCallback(() => {
    setRenewalVisible(true);
  }, []);

  useEffect(() => {
    if (route?.params?.openRenewal) openRenewal();
  }, [openRenewal, route?.params?.openRenewal]);

  const validateForm = () => {
    const newErrors = {};
    const email = String(form.email ?? '').trim();
    const address = String(form.address ?? '').trim();
    const gstCode = String(form.gstCode ?? '').trim();
    const state = String(form.state ?? '').trim();
    const city = String(form.city ?? '').trim();
    const pincode = String(form.pincode ?? '').trim();
    const contactPerson = String(form.contactPerson ?? '').trim();
    const mobile = String(form.mobile ?? '').trim();

    if (!email) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      newErrors.email = 'Enter a valid email address';

    if (!address) newErrors.address = 'Store address is required';

    if (!gstCode) newErrors.gstCode = 'State code is required';
    else if (!/^\d{2}$/.test(gstCode))
      newErrors.gstCode = 'Enter a valid 2 digit state code';

    if (!state) newErrors.state = 'State is required';
    if (!city) newErrors.city = 'City is required';

    if (!pincode) newErrors.pincode = 'Pincode is required';
    else if (!/^\d{6}$/.test(pincode))
      newErrors.pincode = 'Enter a valid 6 digit pincode';

    if (!contactPerson)
      newErrors.contactPerson = 'Contact person name is required';

    if (!mobile) newErrors.mobile = 'Mobile number is required';
    else if (!/^[6-9]\d{9}$/.test(mobile))
      newErrors.mobile = 'Enter a valid 10 digit mobile number';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleUpdate = async () => {
    if (!validateForm()) return;
    try {
      setUpdating(true);
      const formData = new FormData();
      const data = {
        mobile: form.mobile,
        email: form.email,
        businessName: form.businessName,
        businessTypeId: Number(businessTypeId),
        contactPerson: form.contactPerson,
        alternateMobile: form.alternateMobile,
        stateId: Number(stateId),
        city: form.city,
        address: form.address,
        pincode: form.pincode,
        websiteUrl: form.websiteUrl,
        gstNumber: form.gstNumber,
        gstCode: form.gstCode,
        panNumber: form.panNumber,
        fssaiNumber: form.fssaiNumber,
        upiId: form.upiId,
        tradeLicenseNumber: form.tradeLicenseNumber,
      };
      formData.append('data', JSON.stringify(data));

      if (logoFile?.uri) {
        formData.append('logo',logoFile.file);
      }

      const response = await postMethod(
        ApiServices.zenxposUpdateProfile,
        formData,
      );

      if (response?.success) {
        Toast.show({
          type: 'success',
          text1: 'Success',
          text2: response?.message,
        });
        await fetchProfile();
      } else {
        Alert.alert('Error', response?.message || 'Failed to update profile');
      }
    } catch (error) {
      Alert.alert(
        'Error',
        error?.response?.data?.message ||
        'Something went wrong while updating profile',
      );
    } finally {
      setUpdating(false);
    }
  };

  // -------- DELETE ACCOUNT --------
  const handleDeleteAccount = async () => {
    if (deleting) return;
    try {
      setDeleting(true);

      const response = await postMethod(ApiServices.zenxposDeleteAccount, { confirm: true });
      if (!response?.success) throw new Error(response?.errors || 'Unable to delete account.');
      await AsyncStorage.multiRemove(['userToken', 'userData']);
      dispatch(clearUser());
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });

      Toast.show({
        type: 'success',
        text1: 'Account deleted',
        text2: 'Your business account has been removed.',
      });

      setDeleteAccountInfoVisible(false);

      // Optional: navigate to login / clear session
      // navigation.replace('Login');
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Delete failed',
        text2:
          error?.response?.data?.errors ||
          error?.response?.data?.message ||
          error?.message ||
          'Unable to delete account. Please try again.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleLogoUpload = () => {
    launchImageLibrary(
      { mediaType: 'photo', selectionLimit: 1, includeBase64: false },
      response => {
        if (response.didCancel) return;
        if (response.errorCode) {
          Alert.alert(
            'Error',
            response.errorMessage || 'Unable to select image',
          );
          return;
        }
        const asset = response.assets?.[0];
        if (!asset?.uri) return;

        setLogoFile({ file:asset.file,
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || 'business_logo.jpg',
        });
        setLogo(asset.uri);
      },
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader />
        <LoadingOverlay
          visible={loading}
          message="Loading business settings"
          subMessage="Fetching your business profile"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />

      <View style={styles.subContainer}>
        {/* PAGE TITLE */}
        <View style={styles.businessContainer}>
          <Text style={styles.businessText}>Business Settings</Text>
        </View>

        {/* MAIN LAYOUT: fixed left + scrollable right + fixed footer */}
        <View style={styles.mainContainer}>
          {/* ---------- LEFT (FIXED) ---------- */}
          <View style={styles.leftContainer}>
            <View style={styles.logoBlock}>
              <Text style={styles.sectionTitle}>BUSINESS LOGO</Text>
              <TouchableOpacity
                style={styles.logoUpload}
                onPress={handleLogoUpload}
                activeOpacity={0.85}
              >
                {logo ? (
                  <Image
                    source={{ uri: logo }}
                    style={styles.businessLogo}
                    resizeMode="contain"
                  />
                ) : (
                  <>
                    <ImageUploadIcon />
                    <Text style={styles.uploadText}>Upload Logo</Text>
                    <Text style={styles.uploadSize}>Max 5 MB</Text>
                  </>
                )}
              </TouchableOpacity>
              <Text style={styles.imageSize}>512 × 512 px</Text>
            </View>

            <View style={styles.leftDivider} />

            <Text style={styles.sectionTitle}>BUSINESS DETAILS</Text>

            <Field
              label="Business Name"
              required
              value={form.businessName}
              placeholder="Enter business name"
              onChangeText={v => updateField('businessName', v)}
              editable={false}
            />

            <Field
              label="Business Type"
              required
              value={form.businessType}
              placeholder="Select business type"
              onChangeText={v => updateField('businessType', v)}
              editable={false}
            />

            <Field
              label="Email"
              required
              value={form.email}
              placeholder="Enter email"
              onChangeText={v => {
                updateField('email', v);
                if (errors.email) setErrors(p => ({ ...p, email: '' }));
              }}
              keyboardType="email-address"
              error={errors.email}
            />
          </View>

          {/* ---------- RIGHT (SCROLL + FIXED FOOTER) ---------- */}
          <View style={styles.rightPane}>
            <ScrollView
              style={styles.rightScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.rightScrollContent}
            >
              {/* STORE DETAILS */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>STORE DETAILS</Text>

                <View style={styles.row}>
                  <View style={styles.flexLarge}>
                    <Field
                      label="Store Address"
                      required
                      value={form.address}
                      placeholder="Store address"
                      editable={false}
                      error={errors.address}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="State Code"
                      required
                      value={form.gstCode}
                      placeholder="2 digits"
                      onChangeText={v => {
                        const code = v.replace(/\D/g, '').slice(0, 2);
                        updateField('gstCode', code);
                        if (errors.gstCode)
                          setErrors(p => ({ ...p, gstCode: '' }));
                      }}
                      maxLength={2}
                      keyboardType="number-pad"
                      error={errors.gstCode}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="State"
                      required
                      value={form.state}
                      placeholder="Enter state"
                      onChangeText={v => {
                        updateField('state', v);
                        if (errors.state)
                          setErrors(p => ({ ...p, state: '' }));
                      }}
                      error={errors.state}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.flexSmall}>
                    <Field
                      label="City"
                      required
                      value={form.city}
                      placeholder="Enter city"
                      onChangeText={v => {
                        updateField('city', v);
                        if (errors.city)
                          setErrors(p => ({ ...p, city: '' }));
                      }}
                      error={errors.city}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="Pincode"
                      required
                      value={form.pincode}
                      placeholder="6 digits"
                      onChangeText={v => {
                        updateField('pincode', v);
                        if (errors.pincode)
                          setErrors(p => ({ ...p, pincode: '' }));
                      }}
                      keyboardType="number-pad"
                      maxLength={6}
                      error={errors.pincode}
                    />
                  </View>
                  <View style={styles.flexLarge}>
                    <Field
                      label="Contact Person Name"
                      required
                      value={form.contactPerson}
                      placeholder="Enter contact person"
                      onChangeText={v => {
                        updateField('contactPerson', v);
                        if (errors.contactPerson)
                          setErrors(p => ({ ...p, contactPerson: '' }));
                      }}
                      maxLength={10}
                      error={errors.contactPerson}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.flexSmall}>
                    <Field
                      label="Mobile Number"
                      required
                      value={form.mobile}
                      placeholder="10 digit mobile"
                      onChangeText={v => {
                        updateField('mobile', v);
                        if (errors.mobile)
                          setErrors(p => ({ ...p, mobile: '' }));
                      }}
                      keyboardType="phone-pad"
                      maxLength={10}
                      error={errors.mobile}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="Alternate Mobile"
                      value={form.alternateMobile}
                      placeholder="Enter alternate"
                      onChangeText={v => updateField('alternateMobile', v)}
                      keyboardType="phone-pad"
                    />
                  </View>
                  <View style={styles.flexLarge}>
                    <Field
                      label="UPI ID"
                      value={form.upiId}
                      placeholder="Enter UPI ID"
                      onChangeText={v => updateField('upiId', v)}
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.flexSmall}>
                    <Field
                      label="GST No."
                      value={form.gstNumber}
                      placeholder="Enter GST number"
                      onChangeText={v => {
                        const gstValue = v.toUpperCase();
                        setForm(prev => {
                          const updated = {
                            ...prev,
                            gstNumber: gstValue,
                          };
                          if (gstValue.length >= 2) {
                            const gstStateCode = gstValue.substring(0, 2);
                            if (
                              /^\d{2}$/.test(gstStateCode) &&
                              prev.gstCode !== gstStateCode
                            ) {
                              updated.gstCode = gstStateCode;
                            }
                          }
                          return updated;
                        });
                        if (errors.gstCode)
                          setErrors(p => ({ ...p, gstCode: '' }));
                      }}
                      maxLength={15}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="PAN No."
                      value={form.panNumber}
                      placeholder="Enter PAN number"
                      onChangeText={v => updateField('panNumber', v)}
                      maxLength={10}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="FSSAI No."
                      value={form.fssaiNumber}
                      placeholder="Enter FSSAI number"
                      onChangeText={v => updateField('fssaiNumber', v)}
                      maxLength={14}
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="Trade License No."
                      value={form.tradeLicenseNumber}
                      placeholder="Enter license no."
                      onChangeText={v => updateField('tradeLicenseNumber', v)}
                    />
                  </View>
                </View>
              </View>

              {/* LICENSE DETAILS */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>LICENSE DETAILS</Text>
                <View style={styles.row}>
                  <View style={styles.flexSmall}>
                    <Field
                      label="Last Renewal Date"
                      value={form.lastRewenalDate}
                      editable={false}
                    />
                  </View>
                  <View style={styles.flexSmall}>
                    <Field
                      label="Expiry Date"
                      value={form.expiryDate}
                      editable={false}
                    />
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* FIXED FOOTER BUTTONS (styles matched to AddNewCustomerModal) */}
            <View style={styles.footerBar}>
              <TouchableOpacity
                style={styles.deleteAccountButton}
                onPress={() => setDeleteAccountInfoVisible(true)}
                activeOpacity={0.8}
              >
                <View style={styles.buttonContent}>
                  <Icon name="trash-can-outline" size={16} color='var(--module-danger)' />
                  <Text style={styles.deleteAccountButtonText}>
                    Delete Account
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.footerActions}>
                <TouchableOpacity
                  style={styles.renewButton}
                  onPress={openRenewal}
                  activeOpacity={0.8}
                >
                  <View style={styles.buttonContent}>
                    <Icon name="refresh" size={16} color='var(--module-link)' />
                    <Text style={styles.renewButtonText}>Renew Plan</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.updateButton,
                    updating && styles.disabledButton,
                  ]}
                  onPress={handleUpdate}
                  disabled={updating}
                  activeOpacity={0.8}
                >
                  {updating ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <View style={styles.buttonContent}>
                      <Icon
                        name="content-save-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                      <Text style={styles.updateButtonText}>
                        Update Changes
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* EXPIRY NOTICE MODAL */}
      <Modal
        visible={Boolean(expiryNotice)}
        transparent
        animationType="fade"
        onRequestClose={() => setExpiryNotice(null)}
      >
        <View style={styles.renewalOverlay}>
          <View style={styles.expiryNoticeModal}>
            <Text style={styles.renewalTitle}>Your license expires soon</Text>
            <Text style={styles.expiryNoticeMessage}>
              {expiryNotice?.daysRemaining === 0
                ? 'Your ZenxPOS license expires today.'
                : `Your ZenxPOS license expires in ${expiryNotice?.daysRemaining} ${expiryNotice?.daysRemaining === 1 ? 'day' : 'days'
                }.`}
              {'\n'}Expiry date:{' '}
              {formatLicenseExpiryDate(expiryNotice?.date)}
            </Text>
            <View style={styles.expiryNoticeActions}>
              <TouchableOpacity
                style={styles.expiryLaterButton}
                onPress={() => setExpiryNotice(null)}
              >
                <Text style={styles.renewButtonText}>Later</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.updateButton}
                onPress={() => {
                  setExpiryNotice(null);
                  openRenewal();
                }}
              >
                <Text style={styles.updateButtonText}>Renew Plan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* DELETE ACCOUNT CONFIRMATION MODAL */}
      <Modal
        visible={deleteAccountInfoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setDeleteAccountInfoVisible(false)}
      >
        <View style={styles.renewalOverlay}>
          <View style={styles.deleteAccountModal}>
            <Text style={styles.deleteAccountTitle}>Delete Account</Text>
            <Text style={styles.deleteAccountMessage}>
              Delete this business account? The account will become inactive and all business users will be signed out.
              Your settings, users, products and bills are kept, so ZenxPOS support can reactivate the account later.
            </Text>

            <View style={styles.deleteAccountActions}>
              <TouchableOpacity
                style={styles.deleteCancelButton}
                onPress={() => setDeleteAccountInfoVisible(false)}
                disabled={deleting}
                activeOpacity={0.8}
              >
                <View style={styles.buttonContent}>
                  <Icon name="close" size={16} color='var(--module-link)' />
                  <Text style={styles.deleteCancelText}>Cancel</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.deleteConfirmButton,
                  deleting && styles.disabledButton,
                ]}
                onPress={handleDeleteAccount}
                disabled={deleting}
                activeOpacity={0.8}
              >
                {deleting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <View style={styles.buttonContent}>
                    <Icon
                      name="trash-can-outline"
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text style={styles.deleteConfirmText}>Delete</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <SubscriptionRenewalModal
        visible={renewalVisible}
        onClose={() => setRenewalVisible(false)}
        onRenewed={fetchProfile}
      />
    </SafeAreaView>
  );
}

/* -------------------------------------------------------
   REUSABLE FIELD — styled to match AddNewCustomerModal
------------------------------------------------------- */

const Field = ({
  label,
  required = false,
  value = '',
  placeholder = '',
  onChangeText,
  keyboardType,
  editable = true,
  maxLength,
  error,
}) => {
  return (
    <View style={styles.fieldContainer}>
      <Text allowFontScaling={false} style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      <View style={[styles.inputContainer, !editable && styles.disabledInput]}>
        <TextInput
          value={value}
          placeholder={placeholder}
          placeholderTextColor='var(--muted-color)'
          style={[styles.input, !editable && styles.disabledInputText]}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          editable={editable}
          maxLength={maxLength}
          allowFontScaling={false}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

/* -------------------------------------------------------
   STYLES
------------------------------------------------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'var(--dropdown-bg)',
  },

  subContainer: {
    flex: 1,
    backgroundColor: 'var(--module-field)',
    paddingHorizontal: rS(12),
    paddingBottom: rV(8),
    borderTopColor: 'var(--border-color)',
    borderTopWidth: 1,
  },

  businessContainer: {
    flexDirection: 'row',
    marginTop: rV(4),
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  businessText: {
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeBold,
    fontSize: 18,
  },

  /* MAIN LAYOUT */
  mainContainer: {
    marginTop: rV(8),
    flex: 1,
    flexDirection: 'row',
    gap: rS(10),
  },

  /* LEFT (FIXED) */
  leftContainer: {
    width: rS(140),
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 10,
    paddingHorizontal: rS(10),
    paddingVertical: rV(10),
    alignSelf: 'stretch',
  },

  logoBlock: { alignItems: 'center', width: '100%' },

  logoUpload: {
    height: rV(66),
    width: rV(66),
    borderWidth: 1.2,
    borderColor: 'var(--blue)',
    borderStyle: 'dashed',
    borderRadius: 8,
    backgroundColor: 'var(--module-field)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  businessLogo: { width: '100%', height: '100%' },

  uploadText: {
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 11,
    color: 'var(--muted-color)',
    marginTop: rV(3),
  },

  uploadSize: {
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 10,
    color: 'var(--module-link)',
    marginTop: 1,
  },

  imageSize: {
    textAlign: 'center',
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 12,
    color: 'var(--muted-color)',
    marginTop: rV(4),
  },

  leftDivider: {
    height: 1,
    backgroundColor: 'var(--module-field)',
    marginVertical: rV(10),
  },

  sectionTitle: {
    fontFamily: Fonts.FigtreeSemiBold,
    fontSize: 13,
    color: 'var(--module-link)',
    letterSpacing: 0.3,
    marginBottom: rV(8),
  },

  /* RIGHT (SCROLL) */
  rightPane: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 10,
    overflow: 'hidden',
  },

  rightScroll: { flex: 1 },

  rightScrollContent: {
    paddingHorizontal: rS(12),
    paddingTop: rV(10),
    paddingBottom: rV(6),
  },

  /* CARD */
  card: {
    backgroundColor: 'var(--dropdown-bg)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderRadius: 8,
    paddingHorizontal: rS(10),
    paddingVertical: rV(8),
    marginBottom: rV(8),
  },

  cardTitle: {
    fontFamily: Fonts.FigtreeSemiBold,
    fontSize: 13,
    color: 'var(--module-link)',
    letterSpacing: 0.4,
    marginBottom: rV(6),
  },

  /* ROW */
  row: {
    flexDirection: 'row',
    gap: rS(8),
  },

  flexSmall: { flex: 1 },
  flexLarge: { flex: 2.15 },

  /* FIELD — matched to AddNewCustomerModal */
  fieldContainer: {
    marginBottom: rV(8),
  },

  label: {
    fontSize: 14,
    marginBottom: rV(5),
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeMedium,
  },

  required: { color: 'var(--module-danger)' },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: rV(25),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 6,
    backgroundColor: 'var(--module-field)',
  },

  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    paddingHorizontal: rS(8),
    fontSize: 13,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },

  disabledInput: {
    backgroundColor: 'var(--module-field)',
    borderColor: 'var(--border-color)',
  },
  disabledInputText: {
    color: 'var(--muted-color)',
  },

  errorText: {
    color: 'var(--module-danger)',
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 10.5,
    marginTop: rV(2),
  },

  /* FIXED FOOTER — same look & feel as AddNewCustomerModal */
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
    paddingVertical: rV(8),
    paddingHorizontal: rS(10),
  },

  footerActions: {
    flexDirection: 'row',
    gap: rS(8),
  },

  /* BUTTONS — copied height/min-width/padding from AddNewCustomerModal */
  renewButton: {
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--dropdown-bg)',
  },

  renewButtonText: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },

  updateButton: {
    backgroundColor: 'var(--blue)',
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },

  updateButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },

  deleteAccountButton: {
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--module-field)',
  },

  deleteAccountButtonText: {
    color: 'var(--module-danger)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },

  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(5),
  },

  disabledButton: { opacity: 0.7 },

  /* MODALS */
  renewalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  renewalTitle: {
    fontFamily: Fonts.FigtreeBold,
    fontSize: 20,
    color: 'var(--text-color)',
  },
  expiryNoticeModal: {
    width: '92%',
    maxWidth: 460,
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 12,
    padding: 20,
  },
  expiryNoticeMessage: {
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
  },
  expiryNoticeActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
  },
  expiryLaterButton: {
    minHeight: rV(28),
    paddingHorizontal: rS(10),
    justifyContent: 'center',
  },

  /* DELETE ACCOUNT MODAL */
  deleteAccountModal: {
    width: '92%',
    maxWidth: 460,
    backgroundColor: 'var(--dropdown-bg)',
    borderRadius: 12,
    padding: 20,
  },
  deleteAccountTitle: {
    color: 'var(--module-danger)',
    fontFamily: Fonts.FigtreeBold,
    fontSize: 20,
  },
  deleteAccountMessage: {
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
  },
  deleteAccountActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: rS(8),
    marginTop: 20,
  },
  deleteCancelButton: {
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--dropdown-bg)',
  },
  deleteCancelText: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },
  deleteConfirmButton: {
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    backgroundColor: 'var(--red)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirmText: {
    color: '#FFFFFF',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },

});
