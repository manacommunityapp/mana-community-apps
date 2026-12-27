import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS, RADIUS } from '@/constants/config';
import { dayLabel, fromDay, toDay } from '@/services/temporaryRoleService';

/** Picks a day, today or later. With `emptyLabel` it can also be left or made empty. */
export function DayField({ label, value, onChange, earliest, emptyLabel }: {
  label: string; value: string; onChange: (day: string) => void; earliest?: string; emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const first = earliest ? fromDay(earliest) : new Date();
  return (
    <View style={s.gap}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        <TouchableOpacity
          style={s.field}
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value ? dayLabel(value) : emptyLabel ?? 'choose a day'}`}
        >
          <Text style={[s.text, !value && s.empty]}>{value ? dayLabel(value) : emptyLabel ?? 'Choose a day'}</Text>
        </TouchableOpacity>
        {emptyLabel && value ? (
          <TouchableOpacity style={s.clear} onPress={() => { setOpen(false); onChange(''); }} accessibilityRole="button" accessibilityLabel={`Clear ${label}`}>
            <Text style={s.clearText}>Clear</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {open ? (
        <DateTimePicker
          value={value ? fromDay(value) : first}
          mode="date"
          minimumDate={first}
          onChange={(event, date) => {
            // An iPhone keeps the calendar on the screen; elsewhere it has closed by now.
            if (Platform.OS !== 'ios') setOpen(false);
            if (event.type !== 'dismissed' && date) onChange(toDay(date));
          }}
        />
      ) : null}
    </View>
  );
}

/** One of a few answers, such as Permanent or Until a date. */
export function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[s.choice, on && s.choiceOn]}>
      <Text style={[s.text, on && s.choiceTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  gap: { gap: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  field: {
    minHeight: 44, minWidth: 160, justifyContent: 'center', paddingHorizontal: 12, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: COLORS.surface,
  },
  text: { fontSize: 14, color: COLORS.text, fontFamily: 'DMSans-Regular' },
  empty: { color: COLORS.textMuted },
  clear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  clearText: { fontSize: 13, fontWeight: '700', color: COLORS.primary, fontFamily: 'Outfit-Bold' },
  choice: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: RADIUS.md, borderWidth: 1,
    borderColor: '#CBD5E1', backgroundColor: COLORS.surface,
  },
  choiceOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  choiceTextOn: { color: '#fff' },
});
