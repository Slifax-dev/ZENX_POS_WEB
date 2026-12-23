import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from '../native'
import { useCallback, useState } from 'react'
import {  SafeAreaView  } from '../browser'
import { CustomHeader } from '../browser'
import {  rS, rV  } from '../browser'
import { Fonts } from '../browser'
import {  useFocusEffect, useNavigation, useRoute  } from '../browser'

import { RadioIcon as RadioIcon } from '../icons'
import { UnRadioIcon as UnRadioIcon } from '../icons'
import {HelperModule} from '../browser'
import ApiServices from '../../api/apiServices'
import { Toast } from '../browser'
import { ModalFormDropdown, ModalFormFooter, ModalFormInput } from '../components/ModalFormControls'

export default function AddNewHotKeyScreen() {
    const navigation = useNavigation()

    const route = useRoute();
    const editData = route.params?.hotKeyData;
    const { postMethod } = HelperModule()
    const [productList, setProductList] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [selectedProductId, setSelectedProductId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [id, setId] = useState(null);
    const [itemCode, setItemCode] = useState('');
    const [hotKey, setHotKey] = useState('');
    const [errors, setErrors] = useState({});

    const [status, setStatus] = useState('Active');

    const resetForm = () => {
        setId(null)
        setSelectedProduct(null);
        setSelectedProductId(null);
        setItemCode('');
        setHotKey('');
        setErrors({});
        setStatus('Active');
        setProductList([]);
    };

    useFocusEffect(
        useCallback(() => {
            if (editData) {
                populateData(editData);
            } else {
                setId(null)
                resetForm();
            }
        }, [editData])
    );
    const populateData = (data) => {
        setId(data.id);
        setSelectedProduct(data.variantId);
        setSelectedProductId(data.productId);
        setItemCode(data.productCode);
        setHotKey(data.key || '');
        setStatus(data.status === 1 ? 'Active' : 'In-Active');
        setProductList([{
            label: `${data.productCode} - ${data.productFullName} - ${data.packSize}`,
            searchLabel: `${data.productCode} ${data.productFullName}`,
            displayLabel: `${data.productCode} - ${data.productFullName} - ${data.packSize}`,
            value: data.variantId,
            productId: data.productId,
            productCode: data.productCode,
            productFullName: data.productFullName,
            packSize: data.packSize
        }]);
    };
    const getProducts = async (search) => {
        try {
            const payload = { searchStr: search };
            const response = await postMethod(ApiServices.zenxposSearchProducts, payload);

            if (response?.success) {
                const formatted = response.data.map(item => ({
                    label: `${item.productCode} - ${item.productFullName} - ${item.packSize}`,
                    searchLabel: `${item.productCode} ${item.productFullName} ${item.eanCode}`,
                    displayLabel: `${item.productCode} - ${item.productFullName} - ${item.packSize}`,

                    value: item.variantId,
                    ...item,
                }));
                setProductList(formatted);
            }
        } catch (error) {
            console.log("Search Product Error", error);
        }
    };
    const handleProductSelect = (item) => {
        setSelectedProduct(item.value);
        setSelectedProductId(item.productId);
        setItemCode(item.productCode);
        setErrors(prev => ({
            ...prev,
            itemCode: null,
        }));
    }
    const validateForm = () => {
        let tempErrors = {};

        if (!itemCode) {
            tempErrors.itemCode = "Item Code/Item Name are required";
        }
        if (!hotKey.trim()) {
            tempErrors.hotKey = "The key field is required.";
        }
        setErrors(tempErrors);
        return Object.keys(tempErrors).length === 0;
    };
    const handleSave = async () => {
        setErrors({});
        if (!validateForm()) return;
        setLoading(true);
        const isEditing = !!id;
        const apiUrl = isEditing ? ApiServices.zenxposUpdateHotKey : ApiServices.zenxposAddHotKey;

        const payload = {
            productId: selectedProductId,
            variantId: selectedProduct,
            shortKey: hotKey,
            status: status === 'Active' ? 1 : 0
        };
        if (isEditing) {
            payload.id = id;
        }

        try {
            const response = await postMethod(apiUrl, payload);
            if (response.success) {
                Toast.show({
                    type: 'success',
                    text1: 'Success',
                    text2: response?.message || (isEditing ? 'Updated Successfully' : 'Added Successfully'),
                });
                navigation.navigate('SettingScreen',{section:'hotKeys'});
            } else {
                setErrors({ general: response.message || "Something went wrong" });
            }
        } catch (error) {
            const backendErrorMessage = error.response?.data?.message || "Failed to connect to the server";
            setErrors({ general: backendErrorMessage });
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <CustomHeader />
            <View style={styles.subContainer}>
                {/* Top Header */}
                <View style={styles.customerRowContainer}>
                    <View>
                        <Text style={styles.customerText}>Hot Key</Text>

                        <Text style={styles.customerSubText}>
                            Create or Manage Hot Key
                        </Text>
                    </View>
                    <TouchableOpacity style={styles.newManageTouchable} onPress={() => navigation.navigate('SettingScreen',{section:'hotKeys'})} >
                        <Text style={styles.addNewManageText}>
                            Manage Hot Key
                        </Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.formContainer}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <View style={styles.formSubContainer}>
                            <View style={styles.firstRowContainer}>
                                <View style={styles.fieldColumn}>
                                    <Text allowFontScaling={false} style={styles.label}>
                                        Item Code / Item Name <Text style={styles.required}>*</Text>
                                    </Text>
                                    <ModalFormDropdown
                                        icon="magnify"
                                        containerStyle={styles.formField}
                                        data={productList}
                                        search
                                        maxHeight={300}
                                        labelField="displayLabel"
                                        searchField="searchLabel"
                                        valueField="value"
                                        placeholder="Search by item code or name"
                                        searchPlaceholder="Search Item code/Item Name..."
                                        value={selectedProduct}
                                        onChange={handleProductSelect}
                                        onChangeText={getProducts}
                                        inputSearchStyle={styles.inputSearchStyle}
                                        renderItem={(item) => (
                                            <View style={styles.dropdownItemRow}>
                                                <Text style={styles.dropdownItemText}>
                                                    {item.displayLabel}
                                                </Text>
                                            </View>
                                        )}
                                    />


                                    {errors.itemCode && <Text style={styles.fieldError}>{errors.itemCode}</Text>}
                                </View>
                                <View style={styles.fieldColumn}>
                                    <Text allowFontScaling={false} style={styles.label}>
                                        Key <Text style={styles.required}>*</Text>
                                    </Text>
                                    <ModalFormInput
                                        icon="keyboard-outline"
                                        placeholder="Enter Key"
                                        containerStyle={styles.formField}
                                        value={hotKey}
                                        onChangeText={(text) => {
                                            setHotKey(text);
                                            setErrors(prev => ({
                                                ...prev,
                                                hotKey: null,
                                            }));
                                        }}
                                    />
                                    {errors.hotKey && <Text style={styles.fieldError}>{errors.hotKey}</Text>}
                                </View>

                            </View>
                            <View style={styles.statusRow}>
                                <Text style={styles.statusLabel}>Change Status:</Text>
                                {/* Active */}
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={styles.radioContainer}
                                    onPress={() => {
                                        setStatus('Active');
                                    }}>
                                    {status === 'Active' ? <RadioIcon /> : <UnRadioIcon />}
                                    <Text style={styles.radioText}>Active</Text>
                                </TouchableOpacity>
                                {/* In-Active */}
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    style={styles.radioContainer}
                                    onPress={() => {
                                        setStatus('In-Active');
                                    }}
                                >
                                    {status === 'In-Active' ? <RadioIcon /> : <UnRadioIcon />}
                                    <Text style={styles.radioText}>In-Active</Text>
                                </TouchableOpacity>
                            </View>
                            {errors.general && <Text style={[styles.errorText, { alignSelf: 'center' }]}>{errors.general}</Text>}
                            <ModalFormFooter
                                onSave={handleSave}
                                loading={loading}
                                saveLabel={id ? 'Update' : 'Save'}
                                showCancel={false}
                            />
                        </View>

                    </ScrollView>
                </View>

            </View>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'var(--dropdown-bg)',
    },
    subContainer: {
        flex: 1,
        backgroundColor: 'var(--module-field)',
        paddingHorizontal: rS(12),
        paddingBottom: rV(10),
        borderTopColor: 'var(--border-color)',
        borderTopWidth: 1,
    },
    customerRowContainer: {
        flexDirection: 'row',
        marginTop: rV(10),
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    customerText: {
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeSemiBold,
        fontSize: 22,
    },
    customerSubText: {
        color: 'var(--muted-color)',
        fontSize: 12,
        fontFamily: Fonts.FigtreeRegular,
        marginTop: rV(2),
    },
    searchList: {
        borderWidth: 1,
        borderColor: 'var(--border-color)',
        borderRadius: 8,
        backgroundColor: 'var(--dropdown-bg)',
        maxHeight: 200,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: '70%',
        maxHeight: '60%',
        backgroundColor: 'var(--dropdown-bg)',
        borderRadius: 12,
        padding: 15,
    },
    modalTitle: {
        fontSize: 18,
        fontFamily: Fonts.FigtreeSemiBold,
        color: 'var(--text-color)',
        marginBottom: 10,
    },
    searchItem: {
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'var(--border-color)',
    },
    searchItemText: {
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    errorText: {
        color: 'red',
        fontSize: 14,
        fontFamily: Fonts.FigtreeRegular,
        marginBottom: rV(10),
    },
    newManageTouchable: {
        flexDirection: 'row',
        borderColor: 'var(--blue)',
        borderWidth: 1,
        borderRadius: 8,
        height: rV(27),
        alignItems: 'center',
        paddingHorizontal: rS(10),
    },
    addNewManageText: {
        marginLeft: rS(4),
        fontSize: 14,
        fontFamily: Fonts.FigtreeMedium,
        color: 'var(--module-link)',
    },
    formContainer: {
        backgroundColor: 'var(--dropdown-bg)',
        borderRadius: 8,
        marginTop: rV(14)
    },
    formSubContainer: {
        marginHorizontal: rS(14),
        marginVertical: rV(16),
    },
    basicDetailsText: {
        fontSize: 18,
        fontFamily: Fonts.FigtreeSemiBold,
        textTransform: 'uppercase',
        color: 'var(--module-link)',
        marginVertical: rV(10)
    },
    firstRowContainer: {
        flexDirection: 'row',
        gap: rS(12),
    },
    fieldColumn: {
        flex: 1,
        minWidth: 0,
    },
    formField: {
        marginHorizontal: 0,
        height: rV(28),
    },
    fieldError: {
        color: 'var(--module-danger)',
        fontSize: 12,
        fontFamily: Fonts.FigtreeRegular,
        marginTop: rV(3),
    },
    label: {
        fontSize: 14,
        marginBottom: rV(5),
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    required: {
        color: 'var(--module-danger)',
    },
    input: {
        height: rV(28),
        borderColor: 'var(--border-color)',
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: rS(10),
        fontSize: 16,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
        backgroundColor: 'var(--module-field)',
        marginBottom: rV(10)
    },
    disabledInput: {
        backgroundColor: 'var(--module-field)',
    },
    iosPickerContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    iosPickerHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 15,
        backgroundColor: 'var(--dropdown-bg)',
        borderBottomWidth: 1,
        borderBottomColor: 'var(--border-color)',
    },
    iosCancelText: {
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeMedium
    },
    iosDoneText: {
        color: 'var(--module-link)',
        fontFamily: Fonts.FigtreeSemiBold
    },
    dropdown: {
        height: rV(28),
        borderColor: 'var(--border-color)',
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: rS(10),
        fontSize: 16,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
        backgroundColor: 'var(--dropdown-bg)',
        marginBottom: rV(10)
    },
    placeholderStyle: {
        fontSize: 14,
        color: 'var(--muted-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    selectedTextStyle: {
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    itemTextStyle: {
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    saveTouchable: {
        backgroundColor: 'var(--blue)',
        borderRadius: 8,
        paddingVertical: rV(8),
        width: rS(100),
        alignSelf: 'flex-end',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: rV(10),
        marginBottom: rV(10),
    },
    saveText: {
        fontSize: 14,
        fontFamily: Fonts.FigtreeMedium,
        color: '#FFFFFF',
        textAlign: 'center',
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: rV(10),
    },
    statusLabel: {
        fontSize: 14,
        color: 'var(--muted-color)',
        fontFamily: Fonts.FigtreeRegular,
        marginRight: rS(12),
    },
    radioContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginRight: rS(10),
    },
    radioText: {
        marginLeft: rS(6),
        fontSize: 16,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    inputSearchStyle: {
        height: 40,
        borderRadius: 8,
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    dropdownItemRow: {
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: 0.5,
        borderBottomColor: 'var(--border-color)',
    },
    dropdownItemText: {
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
    },
    addText: {
        marginLeft: rS(4),
        fontSize: 14,
        fontFamily: Fonts.FigtreeMedium,
        color: 'var(--module-link)',
    },
    schemeRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 10 },
    deleteBtn: { height: rV(35), justifyContent: 'center', paddingHorizontal: 5, alignItems: 'center', marginBottom: rV(8) },
});