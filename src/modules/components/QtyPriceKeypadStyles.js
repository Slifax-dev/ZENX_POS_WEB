import { StyleSheet } from '../native';
import { Fonts } from '../browser'
import {  rS, rV  } from '../browser'

const KEY_SIZE = 34;

export const keypadStyles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 12,
    paddingBottom: 12,
    paddingRight: rS(12),
    backgroundColor: 'transparent',
  },
  backdropPressable: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  positionedWrapper: {
    position: 'absolute',
    right: rS(12),
  },
  wrapper: {
    width: 232,
    maxWidth: '94%',
    maxHeight: '100%',
    overflow: 'auto',
    paddingHorizontal: rS(6),
    paddingVertical: rV(12),
    borderRadius: 16,
    backgroundColor: 'var(--dropdown-bg)',
    elevation: 20,
    shadowColor: '#0F172A',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    alignItems: 'center',
  },

  /* ── HEADER: label | value box | close icon ── */
  header: {
    flexDirection: 'row',
    alignItems: 'center', // ✅ vertical center all children
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 8,
    paddingHorizontal: 2,
    paddingBottom: 8, // ✅ space between content and border
    borderBottomWidth: 1,
    borderBottomColor: 'var(--border-color)', // ✅ explicit bottom border color
  },
  lable_value: {
    flex: 1, // ✅ take available space
    flexDirection: 'row',
    alignItems: 'center', // ✅ center label & box vertically
    gap: 5,
    marginRight: 6, // ✅ space before close icon
  },
  label: {
    flexShrink: 1, // ✅ allow shrink if tight
    color: 'var(--text-color)',
    fontSize: 15,
    lineHeight: 18, // ✅ match value text line height
    fontFamily: Fonts.FigtreeSemiBold,
    letterSpacing: 0.3,
  },

  /* ── VALUE BOX ── */
  valueDisplay: {
    flexShrink: 0,
    alignSelf: 'center', // ✅ vertically centered with label
    minWidth: 32,
    maxWidth: rS(70),
    height: 22, // ✅ fixed height so it aligns with label
    paddingHorizontal: rS(6),
    borderRadius: 8,
    backgroundColor: 'var(--module-field)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  valueDisplaySelected: {
    backgroundColor: 'var(--module-selected)',
    borderColor: 'var(--blue)',
  },
  valueText: {
    fontSize: 15,
    lineHeight: 18, // ✅ match label line height
    fontFamily: Fonts.FigtreeBold,
    fontWeight: '700',
    color: 'var(--text-color)',
  },
  valueTextSelected: {
    color: 'var(--module-link)',
    fontFamily: Fonts.FigtreeBold,
    fontWeight: '700',
  },

  /* ── GRID ── */
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: rV(5),
  },
  keyWrapper: {
    width: '33.33%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: rV(5),
  },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    backgroundColor: 'var(--module-field)',
    borderWidth: 1.5,
    borderTopColor: 'var(--border-color)',
    borderLeftColor: 'var(--border-color)',
    borderRightColor: 'var(--border-color)',
    borderBottomColor: 'var(--border-color)',
    borderBottomWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyRaised: {
    paddingBottom: 4,
    backgroundColor: 'var(--module-field)',
    borderWidth: 0,
    borderBottomWidth: 0,
    elevation: 9,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
  },
  keyFace: {
    flex: 1,
    width: '100%',
    borderRadius: KEY_SIZE / 2,
    backgroundColor: 'var(--module-field)',
    borderWidth: 1,
    borderColor: 'var(--border-color)',
    borderTopColor: 'var(--border-color)',
    borderLeftColor: 'var(--border-color)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyLabel: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    color: 'var(--text-color)',
    fontSize: 20,
    lineHeight: 15,
    fontFamily: Fonts.FigtreeBold,
  },
  keyDecimalText: {
    color: 'var(--module-link)',
  },
  keyDisabled: {
    opacity: 0.3,
  },

  /* ── DONE BUTTON ── */
  doneBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginTop: rV(8),
    backgroundColor: 'var(--module-success-fill)',
    borderWidth: 1.5,
    borderTopColor: 'var(--green)',
    borderLeftColor: 'var(--green)',
    borderRightColor: 'var(--green)',
    borderBottomColor: 'var(--green)',
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#059669',
    shadowOpacity: 0.4,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
});
