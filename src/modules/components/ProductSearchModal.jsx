// components/ProductSearchModal.js
import { useEffect, useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
} from '../native';
import { Fonts } from '../browser'
import {  rS, rV  } from '../browser'
import { NewSearchIcon as NewSearchIcon } from '../icons'
import { KeyEvent } from '../browser'

const ProductSearchModal = ({
    visible,
    onClose,
    onSelect,
    searchFn,
    selectedProduct = { productId: null, variantId: null },
    minChars = 2,
    debounceMs = 350,
    initialQuery = '',
}) => {
    const [text, setText] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const [keyboardIndex, setKeyboardIndex] = useState(-1);

    useEffect(() => {
        if (visible) {
            setText(initialQuery);
            setResults([]);
        }
    }, [visible, initialQuery]);

    useEffect(() => {
        setKeyboardIndex(-1);
    }, [results]);

    useEffect(() => {
        if (!visible || results.length === 0) return;
        const moveSelection = (event) => {
            if (event.keyCode === 20) {
                setKeyboardIndex((current) => {
                    const next = Math.min(current + 1, results.length - 1);
                    listRef.current?.scrollToIndex({ index: next, animated: true });
                    return next;
                });
            } else if (event.keyCode === 19) {
                setKeyboardIndex((current) => {
                    const next = Math.max(current - 1, 0);
                    listRef.current?.scrollToIndex({ index: next, animated: true });
                    return next;
                });
            } else if ((event.keyCode === 66 || event.keyCode === 23) && keyboardIndex >= 0) {
                onSelect(results[keyboardIndex]);
            }
        };
        KeyEvent.onKeyDownListener(moveSelection);
        return () => KeyEvent.removeKeyDownListener();
    }, [visible, results, keyboardIndex, onSelect]);

    useEffect(() => {
        if (!visible) return;

        const str = text?.trim();
        if (!str || str.length < minChars) {
            setResults([]);
            setLoading(false);
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                setLoading(true);
                const data = await searchFn(str);
                if (!cancelled) setResults(Array.isArray(data) ? data : []);
            } catch (err) {
                console.error('ProductSearchModal search error:', err);
                if (!cancelled) setResults([]);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, debounceMs);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [text, visible, minChars, debounceMs, searchFn]);

    const isTooShort = text.trim().length < minChars;
    const isEmpty = !loading && !isTooShort && results.length === 0;
    const focusSearch = () => inputRef.current?.focus();

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
            onShow={() => requestAnimationFrame(focusSearch)}
        >
            <KeyboardAvoidingView style={styles.overlayCenter} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={styles.content}>
                    <View style={styles.header}>
                        <Text style={styles.title}>Search Product</Text>
                        <TouchableOpacity onPress={onClose} hitSlop={10}>
                            <Text style={styles.close}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity style={styles.inputWrap} onPress={focusSearch} activeOpacity={1} accessible={false}>
                        <TextInput
                            ref={inputRef}
                            style={styles.input}
                            value={text}
                            onChangeText={value => {
                                setText(value);
                                setResults([]);
                            }}
                            placeholder="Search by Product code / name / EAN..."
                            placeholderTextColor='var(--muted-color)'
                            autoCorrect={false}
                            autoCapitalize="none"
                            returnKeyType="search"
                        />
                        <View pointerEvents="none">
                            <NewSearchIcon />
                        </View>
                    </TouchableOpacity>

                    <View style={styles.resultsWrap}>
                        {loading && (
                            <View style={styles.loaderWrap}>
                                <ActivityIndicator size="small" color='var(--module-link)' />
                            </View>
                        )}

                        {isEmpty && <Text style={styles.empty}>No products found</Text>}

                        {!loading && isTooShort && (
                            <Text style={styles.empty}>
                                Type at least {minChars} characters to search
                            </Text>
                        )}

                        {results.length > 0 && (
                            <FlatList
                                ref={listRef}
                                data={results}
                                keyExtractor={(item, idx) =>
                                    `${item.productId}-${item.variantId}-${idx}`
                                }
                                keyboardShouldPersistTaps="handled"
                                showsVerticalScrollIndicator
                                style={{ flex: 1 }}
                                contentContainerStyle={{ paddingBottom: rV(10) }}
                                nestedScrollEnabled={true}
                                renderItem={({ item, index }) => {
                                    const isSelected =
                                        item.productId === selectedProduct.productId &&
                                        item.variantId === selectedProduct.variantId;
                                    return (
                                        <TouchableOpacity
                                            style={[
                                                styles.resultItem,
                                                isSelected && styles.resultItemSelected,
                                                keyboardIndex === index && styles.resultItemKeyboardFocused,
                                            ]}
                                            onPress={() => onSelect(item)}
                                            activeOpacity={0.7}
                                        >
                                            <View style={styles.resultRow}>
                                                <View style={styles.resultLeft}>
                                                    <Text
                                                        style={[
                                                            styles.resultTitle,
                                                            isSelected && { color: 'var(--module-link)' },
                                                        ]}
                                                        numberOfLines={1}
                                                    >
                                                        {item.productFullName} — {item.packSize}
                                                        {isSelected ? '  ✓' : ''}
                                                    </Text>
                                                    <Text style={styles.resultSub} numberOfLines={1}>
                                                        {item.productCode} • EAN: {item.eanCode}
                                                    </Text>
                                                </View>
                                                <View style={styles.priceWrap}>
                                                    <Text style={styles.priceText} numberOfLines={1}>
                                                        Cost: ₹{item.costPrice}
                                                    </Text>
                                                    {item.mrp != null ? <Text style={styles.priceText} numberOfLines={1}>
                                                        MRP: ₹{item.mrp}
                                                    </Text> : null}
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                }}
                            />
                        )}
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

export default ProductSearchModal;

const styles = StyleSheet.create({
    overlayCenter: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
        paddingHorizontal: rS(20),
    },
    content: {
        width: '100%',
        maxWidth: rS(320),
        height: '90%',
        backgroundColor: 'var(--dropdown-bg)',
        borderRadius: 12,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: rS(14),
        paddingVertical: rV(8),
        borderBottomWidth: 1,
        borderBottomColor: 'var(--border-color)',
        backgroundColor: 'var(--module-field)',
    },
    title: { fontSize: 16, color: 'var(--module-link)', fontFamily: Fonts.FigtreeSemiBold },
    close: {
        fontSize: 20,
        color: 'var(--module-link)',
        fontFamily: Fonts.FigtreeMedium,
        paddingHorizontal: rS(4),
    },
    inputWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        margin: rS(5),
        paddingHorizontal: rS(10),
        height: Math.max(44, rV(25)),
        borderWidth: 1,
        borderColor: 'var(--border-color)',
        borderRadius: 8,
        backgroundColor: 'var(--module-field)',
    },
    input: {
        flex: 1,
        height: '100%',
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeRegular,
        padding: 0,
    },
    resultsWrap: { flex: 1, minHeight: rV(160) },
    loaderWrap: { paddingVertical: rV(16), alignItems: 'center' },
    empty: {
        textAlign: 'center',
        paddingVertical: rV(24),
        paddingHorizontal: rS(16),
        color: 'var(--muted-color)',
        fontSize: 13,
        fontFamily: Fonts.FigtreeRegular,
    },
    resultItem: {
        paddingVertical: rV(5),
        paddingHorizontal: rS(10),
        borderBottomWidth: 1,
        borderBottomColor: 'var(--border-color)',
    },
    resultItemSelected: { backgroundColor: 'var(--module-selected)' },
    resultItemKeyboardFocused: { borderColor: 'var(--blue)', borderWidth: 2 },
    resultRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    resultLeft: { flex: 1, marginRight: rS(8) },
    resultTitle: {
        fontSize: 14,
        color: 'var(--text-color)',
        fontFamily: Fonts.FigtreeSemiBold,
    },
    resultSub: {
        fontSize: 11,
        color: 'var(--muted-color)',
        fontFamily: Fonts.FigtreeRegular,
        marginTop: 2,
    },
    priceWrap: {
        alignItems: 'flex-end',
        justifyContent: 'center',
        minWidth: rS(95),
    },
    priceText: {
        fontSize: 11,
        color: 'var(--module-link)',
        fontFamily: Fonts.FigtreeMedium,
        marginTop: 2,
        textAlign: 'right',
    },
});
