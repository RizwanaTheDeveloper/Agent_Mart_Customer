import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#EEF3FB' },
  toolbar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', paddingHorizontal: 14, paddingVertical: 8, gap: 10, borderBottomWidth: 1, borderColor: '#DDE3F0', backgroundColor: '#fff' },
  brand: { flex: 1, minWidth: 120, color: '#0B1F5C', fontSize: 18, fontWeight: '700' },
  button: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  buttonText: { color: '#0B1F5C', fontSize: 14, fontWeight: '600' },
  preview: { padding: 10, backgroundColor: '#E1EAF8' },
  previewText: { color: '#4A5A86', fontSize: 13, lineHeight: 19 },
  content: { flex: 1, position: 'relative' },
  loading: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: '#EEF3FB' },
  error: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 18 },
  title: { color: '#0B1F5C', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  text: { color: '#5B6788', fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
