import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { REQUEST_STATUS, type AccessRequest } from '@/services/accessRequestService';
import { roleLabel } from '@/services/roleHistoryService';
import { dayLabel } from '@/services/temporaryRoleService';

export function AccessRequestCard({ request, title, children }: { request: AccessRequest; title: string; children?: React.ReactNode }) {
  const status = REQUEST_STATUS[request.status];
  return (
    <View style={s.card}>
      <Text style={s.title}>{title}</Text>
      <Text style={[s.status, { color: status.color }]}>{status.label}</Text>
      <Text style={s.body}>{request.reason}</Text>
      <Text style={s.meta}>
        Asked {dayLabel(request.askedAt)}{request.until && request.status !== 'APPROVED' ? `, needed until ${dayLabel(request.until)}` : ''}
      </Text>
      {request.personName ? (
        <Text style={s.meta}>Has now: {request.currentRoles.length ? request.currentRoles.map(roleLabel).join(', ') : 'no other role'}</Text>
      ) : null}
      {request.decidedAt && request.status !== 'WITHDRAWN' ? (
        <Text style={s.meta}>
          {status.label}{request.until && request.status === 'APPROVED' ? ` until ${dayLabel(request.until)}` : ''}{request.decidedBy ? ` by ${request.decidedBy}` : ''}, {dayLabel(request.decidedAt)}{request.decisionNote ? `: ${request.decisionNote}` : ''}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function CardButton({ label, onPress, disabled, primary }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={[s.button, primary && s.primary, disabled && s.disabled]}
    >
      <Text style={[s.buttonText, primary && s.primaryText]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: 10, gap: 4, ...SHADOWS.sm },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  status: { fontSize: 12, fontWeight: '700', fontFamily: 'Outfit-Bold' },
  body: { fontSize: 13, color: COLORS.text, fontFamily: 'DMSans-Regular' },
  meta: { fontSize: 12, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  button: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginTop: 6,
  },
  buttonText: { fontSize: 13, fontWeight: '700', color: COLORS.primary, fontFamily: 'Outfit-Bold' },
  primary: { backgroundColor: COLORS.primary },
  primaryText: { color: '#fff' },
  disabled: { opacity: 0.5 },
});
