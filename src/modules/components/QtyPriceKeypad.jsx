
import { Modal, Pressable, Text, TouchableOpacity, View } from '../native';
import { Icon } from '../browser'
import { keypadStyles as s } from './QtyPriceKeypadStyles';
const KEYS = [
  { value: '1' },
  { value: '2' },
  { value: '3' },
  { value: '4' },
  { value: '5' },
  { value: '6' },
  { value: '7' },
  { value: '8' },
  { value: '9' },
  { value: '.' },
  { value: '0' },
  { value: 'backspace' },
];

export default function QtyPriceKeypad({
  visible,
  value,
  allowDecimals,
  label,
  fresh,
  topInset,
  onKeyPress,
  onBackspace,
  onDone,
  onClose,
}) {
  if (!visible) return null
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={s.modalBackdrop}>
        <Pressable style={s.backdropPressable} onPress={onClose} />
        <View
          accessibilityLabel="Numeric keypad"
          style={[
            s.wrapper,
            topInset != null && [
              s.positionedWrapper,
              { top: 'clamp(12px, ' + topInset + 'px, 100dvh - 370px)', maxHeight: 'calc(100dvh - 24px)' },
            ],
          ]}
        >
          {/* ✅ label + value display side-by-side + close icon */}
          <View style={s.header}>
            <View style={s.lable_value}>
              <Text style={s.label} numberOfLines={1}>
                {label || 'Enter value'}
              </Text>
              <View style={[s.valueDisplay, fresh && s.valueDisplaySelected]}>
                <Text style={[s.valueText, fresh && s.valueTextSelected]}
                  numberOfLines={1}>
                  {String(value ?? '') || '0'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close keypad"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="close" size={16} color='var(--text-color)' />
            </TouchableOpacity>
          </View>

          <View style={s.grid}>
            {KEYS.map(({ value: key, letters }) => {
              const isDecimal = key === '.';
              const isBackspace = key === 'backspace';
              const disabled = isDecimal && !allowDecimals;
              return (
                <View key={key} style={s.keyWrapper}>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isBackspace
                        ? 'Backspace'
                        : letters
                          ? `${key}, ${letters}`
                          : key
                    }
                    style={[s.key, s.keyRaised, disabled && s.keyDisabled]}
                    onPress={() => {

                      if (isBackspace) onBackspace();
                      else onKeyPress(key);
                    }}
                  >
                    <View style={s.keyFace}>
                      {isBackspace ? (
                        <Icon
                          name="backspace-outline"
                          size={16}
                          color='var(--text-color)'
                        />
                      ) : (
                        <View style={s.keyLabel}>
                          <Text
                            style={[s.keyText, isDecimal && s.keyDecimalText]}
                          >
                            {key}
                          </Text>
                          {!!letters && (
                            <Text style={s.keyLetters}>{letters}</Text>
                          )}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
          <TouchableOpacity
            style={s.doneBtn}
            activeOpacity={0.7}
            accessibilityRole="button"
            onPress={onDone}
          >
            <Icon name="check" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
