import { useState } from 'react';
import { StyleSheet, TouchableOpacity } from '../native';

const KeyboardTouchable = ({ onFocus, onBlur, style, ...props }) => {
  const [focused, setFocused] = useState(false);

  return (
    <TouchableOpacity
      {...props}
      accessible
      accessibilityRole="button"
      focusable
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[style, focused && styles.focused]}
    />
  );
};

const styles = StyleSheet.create({
  focused: {
    borderWidth: 2,
    borderColor: 'var(--green)',
    borderRadius: 8,
  },
});

export default KeyboardTouchable;
