import { AsyncStorage } from '../browser'
import { useDispatch } from 'react-redux';
import { clearUser } from '../../redux/authSlice';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
} from '../native';
import {  SafeAreaView  } from '../browser'
import {  widthPercentageToDP as wp  } from '../browser'
import { Icon } from '../browser'

import { CustomHeader } from '../browser'
import LoadingOverlay from '../components/LoadingOverlay';
import { rS } from '../browser'
import { Fonts } from '../browser'
import { Building2, CalendarDays, Contact, FileText, ImagePlus, MapPin, RefreshCw, Save, Trash2 } from 'lucide-react'
import './BusinessSettings.css'
import ApiServices from '../../api/apiServices'
import {HelperModule} from '../browser'
import {  launchImageLibrary  } from '../browser'
import { Toast } from '../browser'
import {
  formatLicenseExpiryDate,
  getLicenseDaysRemaining,
} from '../utils/licenseExpiry';

export default function BusinessSettingsScreen({ route, navigation }) {
  const dispatch = useDispatch();
  const settings = useRef(null);
  const { getMethod, postMethod } = HelperModule();
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  // The workspace owns the renewal dialog; it announces a verified payment.
  const { open } = navigation;
  const openRenewal = useCallback(() => open('Renew subscription'), [open]);

  useEffect(() => {
    window.addEventListener('zenx:renewed', fetchProfile);
    return () => window.removeEventListener('zenx:renewed', fetchProfile);
  }, [fetchProfile]);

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
    if (!validateForm()) {
      requestAnimationFrame(() => settings.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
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

  const daysLeft = getLicenseDaysRemaining(form.expiryDate);
  const license =
    daysLeft === null
      ? null
      : daysLeft < 0
      ? { tone: 'danger', text: 'Expired' }
      : daysLeft <= 30
      ? { tone: 'warning', text: daysLeft === 0 ? 'Expires today' : daysLeft + ' days left' }
      : { tone: 'success', text: 'Active · ' + daysLeft + ' days left' };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader />

      <div ref={settings} className="business-settings">
        <header className="business-header">
          <h2>Business Settings</h2>
          <p>Business profile, store address, contact and registration details.</p>
        </header>
        <div className="business-scroll">
          <div className="business-layout">
            <aside className="business-sidebar">
              <section>
                <h3><Building2 />Business details</h3>
                <button className="business-logo" onClick={handleLogoUpload}>
                  {logo ? <img src={logo} alt="Business logo" /> : <ImagePlus />}
                  <span>{logo ? 'Change logo' : 'Upload logo'}
                    <small>512 &times; 512 px &middot; Max 5 MB</small>
                  </span>
                </button>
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
              </section>
              <section>
                <h3>
                  <CalendarDays />License details
                  {license && <span className="business-badge" data-tone={license.tone}>{license.text}</span>}
                </h3>
                <Field
                  label="Last Renewal Date"
                  value={form.lastRewenalDate}
                  editable={false}
                />
                <Field
                  label="Expiry Date"
                  value={form.expiryDate}
                  editable={false}
                />
              </section>
            </aside>
            <div className="business-details">
              <section>
                <h3><MapPin />Store address</h3>
                <div className="business-fields">
                  <Field
                    wide
                    label="Store Address"
                    required
                    value={form.address}
                    placeholder="Store address"
                    editable={false}
                    error={errors.address}
                  />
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
                </div>
              </section>
              <section>
                <h3><Contact />Contact &amp; payment</h3>
                <div className="business-fields">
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
                  <Field
                    label="UPI ID"
                    value={form.upiId}
                    placeholder="Enter UPI ID"
                    onChangeText={v => updateField('upiId', v)}
                  />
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
                  <Field
                    label="Alternate Mobile"
                    value={form.alternateMobile}
                    placeholder="Enter alternate"
                    onChangeText={v => updateField('alternateMobile', v)}
                    keyboardType="phone-pad"
                  />
                </div>
              </section>
              <section>
                <h3><FileText />Registration details</h3>
                <div className="business-fields">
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
                  <Field
                    label="PAN No."
                    value={form.panNumber}
                    placeholder="Enter PAN number"
                    onChangeText={v => updateField('panNumber', v)}
                    maxLength={10}
                  />
                  <Field
                    label="FSSAI No."
                    value={form.fssaiNumber}
                    placeholder="Enter FSSAI number"
                    onChangeText={v => updateField('fssaiNumber', v)}
                    maxLength={14}
                    keyboardType="number-pad"
                  />
                  <Field
                    label="Trade License No."
                    value={form.tradeLicenseNumber}
                    placeholder="Enter license no."
                    onChangeText={v => updateField('tradeLicenseNumber', v)}
                  />
                </div>
              </section>
            </div>
          </div>
        </div>
        <div className="business-actions">
          <button className="business-delete" onClick={() => setDeleteAccountInfoVisible(true)}>
            <Trash2 />Delete Account
          </button>
          <button onClick={openRenewal}><RefreshCw />Renew Plan</button>
          <button className="business-update" onClick={handleUpdate} disabled={updating}>
            <Save />{updating ? 'Updating...' : 'Update Changes'}
          </button>
        </div>
      </div>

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
    </SafeAreaView>
  );
}

const Field = ({
  wide = false,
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
  const Control = wide ? 'textarea' : 'input';
  return (
    <label className="business-field" data-wide={wide}>
      <span>{label}{required && <b> *</b>}</span>
      <Control
        rows={wide ? 2 : undefined}
        aria-label={label}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? 'business-error-' + label.replaceAll(' ', '-') : undefined}
        value={value}
        placeholder={placeholder}
        onChange={event => onChangeText?.(event.target.value)}
        inputMode={{ 'phone-pad': 'tel', 'number-pad': 'numeric', 'email-address': 'email' }[keyboardType]}
        readOnly={!editable}
        title={!editable ? value : undefined}
        maxLength={maxLength}
      />
      {error && <small role="alert" id={'business-error-' + label.replaceAll(' ', '-')}>{error}</small>}
    </label>
  );
};

/* -------------------------------------------------------
   STYLES
------------------------------------------------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: 'var(--dropdown-bg)',
  },

  renewButtonText: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },

  updateButton: {
    backgroundColor: 'var(--blue)',
    minHeight: 40,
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
    width: '100%',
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
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
  },
  expiryLaterButton: {
    minHeight: 40,
    paddingHorizontal: rS(10),
    justifyContent: 'center',
  },

  /* DELETE ACCOUNT MODAL */
  deleteAccountModal: {
    width: '100%',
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
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rS(8),
    marginTop: 20,
  },
  deleteCancelButton: {
    minHeight: 40,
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
    minHeight: 40,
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
