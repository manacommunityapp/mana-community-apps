import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { useCheckoutOptions } from '@/hooks/useCheckoutOptions';
import PaymentGatewaySelector from '@/components/payment/PaymentGatewaySelector';
import { PaymentStatusBadge } from '@/components/payment/PaymentStatusBadge';
import { unifiedPaymentService, type PaymentOrder } from '@/services/unifiedPaymentService';

let CFPaymentGatewayService: any = null;
let CFSession: any = null;
let CFEnvironment: any = null;
try {
  const sdk = require('react-native-cashfree-pg-sdk');
  const contracts = require('cashfree-pg-api-contract');
  CFPaymentGatewayService = sdk.CFPaymentGatewayService;
  CFSession = contracts.CFSession;
  CFEnvironment = contracts.CFEnvironment;
} catch {}

type FlowState = 'idle' | 'creating' | 'sdk' | 'verifying' | 'done';

/**
 * Pays for a vehicle-care booking or wash plan. The server prices the order from the booking or
 * plan itself, and confirms it once the gateway reports the payment.
 */
export default function VehicleCarePayScreen() {
  const { kind, id, title, amount } = useLocalSearchParams<{ kind: 'booking' | 'plan'; id: string; title?: string; amount?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const communityId = Number(user?.communityId ?? 0);
  const isPlan = kind === 'plan';
  const displayAmount = Number(amount ?? 0);

  const { options, loading: optionsLoading } = useCheckoutOptions();
  const [gateway, setGateway] = useState('');
  const [manualMode, setManualMode] = useState<string | undefined>();
  const [flow, setFlow] = useState<FlowState>('idle');
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (options?.defaultGateway && !gateway) setGateway(options.defaultGateway);
  }, [options, gateway]);

  const finish = useCallback((result: PaymentOrder) => {
    setOrder(result);
    setFlow('done');
    void qc.invalidateQueries({ queryKey: ['vc-my-bookings'] });
    void qc.invalidateQueries({ queryKey: ['vc-my-plans'] });
  }, [qc]);

  const launchCashfree = useCallback((created: PaymentOrder) => {
    if (!CFPaymentGatewayService || !CFSession || !CFEnvironment || !created.paymentSessionId) {
      Alert.alert('Payment error', 'The payment could not be started on this phone.');
      setFlow('idle');
      return;
    }
    const env = (created.gatewayAppId ?? '').startsWith('TEST') ? CFEnvironment.SANDBOX : CFEnvironment.PRODUCTION;
    CFPaymentGatewayService.setCallback({
      onVerify: async () => {
        setFlow('verifying');
        try {
          finish(await unifiedPaymentService.verifyPayment(created.id));
        } catch (err: any) {
          setVerifyError(err?.response?.data?.message ?? 'We could not confirm this payment. Check Payment history before paying again.');
          finish(created);
        }
      },
      onError: (error: any) => {
        Alert.alert('Payment failed', error?.message ?? 'The payment did not go through.');
        setFlow('idle');
      },
    });
    CFPaymentGatewayService.doPayment(new CFSession(created.paymentSessionId, created.gatewayOrderId, env));
  }, [finish]);

  const pay = async () => {
    if (!gateway || flow !== 'idle') return;
    setFlow('creating');
    try {
      const created = await unifiedPaymentService.createOrder({
        referenceType: isPlan ? 'VEHICLE_CARE_PLAN' : 'VEHICLE_CARE_BOOKING',
        referenceId: Number(id),
        gateway: gateway as any,
        communityId,
        amount: displayAmount,
      });
      if (gateway === 'CASHFREE') {
        setFlow('sdk');
        launchCashfree(created);
      } else {
        finish(created);
      }
    } catch (err: any) {
      setFlow('idle');
      Alert.alert('Payment error', err?.response?.data?.message ?? err?.message ?? 'Please try again.');
    }
  };

  if (flow === 'done' && order) {
    const paid = order.status === 'SUCCESS';
    return (
      <>
        <Stack.Screen options={{ title: 'Payment' }} />
        <View style={s.result}>
          <PaymentStatusBadge status={order.status} style={s.badge} />
          <Text style={s.resultTitle}>
            {paid ? (isPlan ? 'Your wash plan has started' : 'Booking confirmed') : order.status === 'PENDING' || order.status === 'INITIATED' ? 'Payment pending' : `Payment ${order.status.toLowerCase()}`}
          </Text>
          <Text style={s.resultSub}>
            {paid
              ? isPlan
                ? 'Use your plan washes when you book.'
                : 'A Washcaro technician will take the job; you will see their name in My Bookings.'
              : isPlan
                ? 'The plan starts once the payment is confirmed.'
                : 'Your slot is held for 30 minutes while the payment is confirmed.'}
          </Text>
          {verifyError ? <Text style={s.error}>{verifyError}</Text> : null}
          {order.failureReason ? <Text style={s.error}>{order.failureReason}</Text> : null}
          <TouchableOpacity
            accessibilityRole="button"
            style={s.doneBtn}
            onPress={() => router.replace((isPlan ? '/vehicle-care/plans' : '/vehicle-care/my-bookings') as never)}
          >
            <Text style={s.doneText}>{isPlan ? 'My plans' : 'My bookings'}</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  if (optionsLoading) {
    return <View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
  }

  return (
    <>
      <Stack.Screen options={{ title: isPlan ? 'Pay for your plan' : 'Pay for your booking' }} />
      <ScrollView style={s.container} contentContainerStyle={s.content}>
        <View style={s.card}>
          <View style={s.row}>
            <Ionicons name={isPlan ? 'calendar-outline' : 'car-sport-outline'} size={22} color={COLORS.primary} />
            <Text style={s.cardTitle}>{title ?? (isPlan ? 'Wash plan' : 'Vehicle care booking')}</Text>
          </View>
          <View style={s.amountRow}>
            <Text style={s.amountLabel}>To pay</Text>
            <Text style={s.amountValue}>{displayAmount > 0 ? `₹${displayAmount.toLocaleString('en-IN')}` : '—'}</Text>
          </View>
          <Text style={s.note}>The amount is set by the server from your {isPlan ? 'plan' : 'booking'}.</Text>
        </View>

        <View style={s.card}>
          <Text style={s.sectionTitle}>Choose how to pay</Text>
          {options ? (
            <PaymentGatewaySelector
              options={options}
              selectedGateway={gateway}
              selectedManualMode={manualMode}
              onChange={(gw, mode) => { setGateway(gw); setManualMode(mode); }}
            />
          ) : (
            <PaymentGatewaySelector loading={true} />
          )}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={[s.payBtn, (!gateway || flow !== 'idle') && s.disabled]}
          onPress={() => void pay()}
          disabled={!gateway || flow !== 'idle'}
        >
          {flow === 'creating' ? <ActivityIndicator color="#fff" /> : (
            <>
              <Ionicons name="lock-closed-outline" size={18} color="#fff" />
              <Text style={s.payText}>Pay{displayAmount > 0 ? ` ₹${displayAmount.toLocaleString('en-IN')}` : ''}</Text>
            </>
          )}
        </TouchableOpacity>
        {flow === 'verifying' && (
          <View style={s.row}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={s.note}>Confirming the payment…</Text>
          </View>
        )}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, padding: 16, gap: 10, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: COLORS.text },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  amountLabel: { fontSize: 14, color: COLORS.textMuted },
  amountValue: { fontSize: 20, fontWeight: '900', color: COLORS.primary },
  note: { fontSize: 12, color: COLORS.textMuted },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, borderRadius: RADIUS.xl, paddingVertical: 16, ...SHADOWS.md },
  payText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.5 },
  result: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14, backgroundColor: COLORS.background },
  badge: { transform: [{ scale: 1.3 }] },
  resultTitle: { fontSize: 22, fontWeight: '900', color: COLORS.text, textAlign: 'center', marginTop: 8 },
  resultSub: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },
  error: { fontSize: 13, color: COLORS.error, textAlign: 'center' },
  doneBtn: { marginTop: 12, backgroundColor: COLORS.primary, paddingHorizontal: 40, paddingVertical: 14, borderRadius: RADIUS.xl },
  doneText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
