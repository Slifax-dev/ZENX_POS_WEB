import { StyleSheet, Text, View } from '../native';
import { Icon } from '../browser'
import { Fonts } from '../browser'
import { businessNow } from '../../utils/serverClock';

const PLACEHOLDER = /\{\{\s*([a-z][a-z0-9_]{0,39})\s*\}\}/g;

export const renderTemplate = (body, values) =>
  String(body || '').replace(PLACEHOLDER, (_whole, key) => {
    const value = String(values?.[key] ?? '').trim();
    return value || `[${key.replace(/_/g, ' ')}]`;
  });

  
// Store time (server clock, store zone), never the device's own zone.
const clockText = () => {
  const now = businessNow();
  if (!now) return '';
  const hours = now.getHours();
  return `${hours % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
};

// How the customer sees the message: a chat from the ZenxPOS business number.
export default function WhatsAppPreview({ body, values, recipientLabel }) {
  const empty = !body;
  return (
    <View style={styles.phone}>
      <View style={styles.header}>
        <Icon name="arrow-left" size={18} color="#FFFFFF" />
        <View style={styles.avatar}><Text style={styles.avatarText}>Z</Text></View>
        <View style={styles.headerText}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>ZenxPOS</Text>
            <Icon name="check-decagram" size={13} color="#25D366" />
          </View>
          <Text style={styles.sub} numberOfLines={1}>{recipientLabel ? `To ${recipientLabel}` : 'Business account'}</Text>
        </View>
        <Icon name="dots-vertical" size={18} color="#FFFFFF" />
      </View>
      <View style={styles.chat}>
        <View style={styles.dayPill}><Text style={styles.dayText}>Today</Text></View>
        {empty ? (
          <Text style={styles.placeholder}>Pick a template to see the message here.</Text>
        ) : (
          <View style={styles.bubble}>
            <Text style={styles.message}>{renderTemplate(body, values)}</Text>
            <Text style={styles.time}>{clockText()}</Text>
          </View>
        )}
      </View>
      <View style={styles.composer}>
        <View style={styles.inputFake}><Text style={styles.inputText}>Message</Text></View>
        <View style={styles.mic}><Icon name="microphone" size={16} color="#FFFFFF" /></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phone: { flex: 1, borderRadius: 18, overflow: 'hidden', borderWidth: 6, borderColor: '#1D2939', backgroundColor: '#EFEAE2' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#075E54', paddingHorizontal: 10, paddingVertical: 8 },
  avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#25D366', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: Fonts.FigtreeBold, color: '#FFFFFF', fontSize: 14 },
  headerText: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontFamily: Fonts.FigtreeSemiBold, color: '#FFFFFF', fontSize: 14 },
  sub: { fontFamily: Fonts.FigtreeRegular, color: '#D1F4CC', fontSize: 11 },
  chat: { flex: 1, padding: 12 },
  dayPill: { alignSelf: 'center', backgroundColor: '#FFFFFFCC', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 10 },
  dayText: { fontFamily: Fonts.FigtreeMedium, fontSize: 10, color: '#54656F' },
  placeholder: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: '#667781', textAlign: 'center', marginTop: 24 },
  bubble: { alignSelf: 'flex-start', maxWidth: '92%', backgroundColor: '#FFFFFF', borderRadius: 10, borderTopLeftRadius: 0, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 18, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 1, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  message: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, lineHeight: 18, color: '#111B21' },
  time: { position: 'absolute', right: 8, bottom: 4, fontFamily: Fonts.FigtreeRegular, fontSize: 9, color: '#667781' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6 },
  inputFake: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  inputText: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: '#8696A0' },
  mic: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#00A884', alignItems: 'center', justifyContent: 'center' },
});
