import {
  ActivityIndicator,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from '../native';
import {  Dropdown  } from '../browser'
import { Icon } from '../browser'
import { Fonts } from '../browser'
import {  rS, rV  } from '../browser'
import {  widthPercentageToDP as wp  } from '../browser'

export function ModalFormInput({
  icon,
  containerStyle,
  rightAccessory,
  ...inputProps
}) {
  return (
    <View style={[styles.fieldContainer, containerStyle]}>
      <View style={styles.fieldIcon}>
        <Icon name={icon} size={16} color="#FFFFFF" />
      </View>
      <TextInput
        {...inputProps}
        placeholderTextColor={inputProps.placeholderTextColor || 'var(--muted-color)'}
        style={[styles.input, inputProps.style]}
      />
      {rightAccessory}
    </View>
  );
}

export function ModalFormDropdown({
  icon,
  containerStyle,
  menuStyle,
  ...dropdownProps
}) {
  return (
    <View style={[styles.fieldContainer, containerStyle]}>
      <View style={styles.fieldIcon}>
        <Icon name={icon} size={16} color="#FFFFFF" />
      </View>
      <Dropdown
        {...dropdownProps}
        style={styles.dropdown}
        containerStyle={[
          styles.dropdownMenu,
          menuStyle,
        ]}
        dropdownPosition="bottom"
        placeholderStyle={styles.placeholder}
        selectedTextStyle={styles.selectedText}
        itemTextStyle={styles.itemText}
        iconColor='var(--text-color)'
      />
    </View>
  );
}

export function ModalFormFooter({
  onCancel,
  onSave,
  loading,
  saveLabel,
  compact = false,
  showCancel = true,
}) {
  return (
    <View style={[styles.footer, compact && styles.compactFooter]}>
      {showCancel ? (
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onCancel}
          disabled={loading}
          activeOpacity={0.8}
        >
          <View style={styles.buttonContent}>
            <Icon name="close" size={16} color='var(--module-link)' />
            <Text style={styles.cancelText}>Cancel</Text>
          </View>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity
        style={[styles.saveButton, loading && styles.disabledButton]}
        onPress={onSave}
        disabled={loading}
        activeOpacity={0.8}
      >
        <View style={styles.buttonContent}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Icon name="check" size={16} color="#FFFFFF" />
          )}
          <Text style={styles.saveText}>{saveLabel}</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = {
  fieldContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: rV(25),
    borderColor: 'var(--border-color)',
    borderWidth: 1,
    borderRadius: 6,
    marginHorizontal: rS(14),
    backgroundColor: 'var(--dropdown-bg)',
    overflow: 'hidden',
  },
  fieldIcon: {
    width: rS(20),
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--blue)',
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    paddingHorizontal: rS(6),
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  dropdown: {
    flex: 1,
    height: '100%',
    borderWidth: 0,
    paddingHorizontal: rS(6),
    backgroundColor: 'var(--dropdown-bg)',
  },
  dropdownMenu: {
    marginTop: -(StatusBar.currentHeight || 0),
  },
  placeholder: {
    fontSize: 14,
    color: 'var(--muted-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  selectedText: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  itemText: {
    fontSize: 14,
    color: 'var(--text-color)',
    fontFamily: Fonts.FigtreeRegular,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: rS(8),
    paddingHorizontal: rS(14),
    paddingVertical: rV(8),
    marginTop: rV(12),
    borderTopWidth: 1,
    borderTopColor: 'var(--border-color)',
    backgroundColor: 'var(--dropdown-bg)',
  },
  compactFooter: {
    paddingBottom: rV(2),
    marginTop: rV(6),
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rS(5),
  },
  cancelButton: {
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButton: {
    backgroundColor: 'var(--blue)',
    height: rV(20),
    minWidth: wp(10),
    paddingHorizontal: rS(14),
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.7,
  },
  cancelText: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },
  saveText: {
    color: '#FFFFFF',
    fontFamily: Fonts.FigtreeMedium,
    fontSize: 14,
  },
};
