import { StyleSheet } from 'react-native';
import { COLORS, FONTS, RADIUS } from '@/constants/config';

export const edStyles = StyleSheet.create({
  card: { padding: 14, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 10 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  muted: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.backgroundAlt, gap: 8 },
  itemText: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.text, flex: 1 },
  input: { height: 41, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.backgroundAlt, paddingHorizontal: 11, fontFamily: FONTS.regular, fontSize: 13, color: COLORS.text },
  btn: { minHeight: 38, paddingHorizontal: 13, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  btnText: { fontFamily: FONTS.bold, fontSize: 12, color: '#fff' },
  btnOutline: { minHeight: 38, paddingHorizontal: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  btnOutlineText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.text },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.backgroundAlt },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  chipTextActive: { color: '#fff' },
  notice: { padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.primaryLight, fontFamily: FONTS.regular, fontSize: 12, color: COLORS.primary },
});

export const val = (r: Record<string, any> | undefined, ...keys: string[]) => {
  for (const k of keys) if (r?.[k] !== undefined && r?.[k] !== null && r?.[k] !== '') return String(r[k]);
  return '—';
};
