import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, RADIUS } from '@/constants/config';
import { PaymentStatusBadge } from '@/components/payment/PaymentStatusBadge';
import { ManaBadge, ManaButton, ManaCard, ManaTopBar } from '@/components/ui';

export default function PaymentResultScreen() {
  const {
    status,
    orderId,
    gateway,
    grossAmount,
    message,
  } = useLocalSearchParams<{
    status: string;
    orderId?: string;
    gateway?: string;
    grossAmount?: string;
    message?: string;
  }>();
  const router = useRouter();
  const { palette } = useAppTheme();

  const isSuccess = status === 'SUCCESS' || status === 'PAID';
  const isPending = status === 'PENDING' || status === 'INITIATED';
  const isFailed = status === 'FAILED';

  const icon: keyof typeof Ionicons.glyphMap = isSuccess
    ? 'checkmark-circle'
    : isPending
    ? 'time'
    : 'close-circle';

  const statusColors = isSuccess
    ? { bg: palette.successLight, fg: palette.onSuccessContainer }
    : isPending
    ? { bg: palette.warningLight, fg: palette.onWarningContainer }
    : { bg: palette.dangerLight, fg: palette.onErrorContainer };

  const parsedAmount = grossAmount ? Number(grossAmount) : 0;

  return (
    <SafeAreaView style={[s.root, { backgroundColor: palette.appBg }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ManaTopBar
        title="Payment Receipt"
        subtitle={orderId ? `Order #${orderId}` : 'Transaction summary'}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={s.container}>
        <ManaCard style={s.card}>
          <View style={[s.iconCircle, { backgroundColor: statusColors.bg }]}>
            <Ionicons name={icon} size={42} color={statusColors.fg} />
          </View>

          <PaymentStatusBadge status={status} style={s.badge} />

          <Text style={[s.title, { color: palette.text }]}>
            {isSuccess
              ? 'Payment Successful'
              : isPending
              ? 'Payment Pending'
              : isFailed
              ? 'Payment Failed'
              : `Payment ${status ?? ''}`}
          </Text>

          {parsedAmount > 0 ? (
            <Text style={[s.amount, { color: palette.primary }]}>
              ₹{parsedAmount.toLocaleString('en-IN')}
            </Text>
          ) : null}

          <View style={[s.metaBox, { backgroundColor: palette.surfaceSubtle, borderColor: palette.border }]}>
            {gateway ? (
              <View style={s.metaRow}>
                <Text style={[s.metaLabel, { color: palette.textMuted }]}>Payment method</Text>
                <Text style={[s.metaValue, { color: palette.text }]}>{gateway}</Text>
              </View>
            ) : null}
            {orderId ? (
              <View style={s.metaRow}>
                <Text style={[s.metaLabel, { color: palette.textMuted }]}>Reference ID</Text>
                <Text style={[s.metaValue, { color: palette.text }]}>#{orderId}</Text>
              </View>
            ) : null}
            <View style={s.metaRow}>
              <Text style={[s.metaLabel, { color: palette.textMuted }]}>Status</Text>
              <ManaBadge
                variant={isSuccess ? 'success' : isPending ? 'warning' : 'error'}
                label={isSuccess ? 'Confirmed' : isPending ? 'Processing' : 'Failed'}
              />
            </View>
          </View>

          {isPending ? (
            <View style={[s.infoBox, { backgroundColor: palette.warningLight }]}>
              <Ionicons name="information-circle" size={18} color={palette.onWarningContainer} />
              <Text style={[s.infoText, { color: palette.onWarningContainer }]}>
                Your payment is being processed. Confirmation will update automatically once settled.
              </Text>
            </View>
          ) : null}

          {message ? (
            <Text style={[s.sub, { color: isFailed ? palette.danger : palette.textSecondary }]}>
              {message}
            </Text>
          ) : null}
        </ManaCard>

        <View style={s.actions}>
          <ManaButton
            label="Done"
            onPress={() => router.back()}
            variant="primary"
            fullWidth
          />
          {isSuccess ? (
            <ManaButton
              label="Go to Home"
              onPress={() => router.replace('/')}
              variant="secondary"
              fullWidth
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  card: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    marginTop: 2,
  },
  title: {
    ...DESIGN_TYPOGRAPHY.headlineLg,
    textAlign: 'center',
  },
  amount: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: 'Outfit-Bold',
    fontVariant: ['tabular-nums'],
  },
  metaBox: {
    width: '100%',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLabel: {
    ...DESIGN_TYPOGRAPHY.bodySm,
  },
  metaValue: {
    ...DESIGN_TYPOGRAPHY.labelMd,
    fontVariant: ['tabular-nums'],
  },
  sub: {
    ...DESIGN_TYPOGRAPHY.bodyMd,
    textAlign: 'center',
  },
  infoBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.md,
  },
  infoText: {
    ...DESIGN_TYPOGRAPHY.bodySm,
    flex: 1,
  },
  actions: {
    gap: 10,
  },
});
