import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';
import { appLockService } from '@/services/appLockService';

interface GuardPinSetupModalProps {
  visible: boolean;
  userId?: number | string | null;
  onDone: () => void;
  onDismiss: () => void;
}

/** Lets a guard create a 4-digit PIN so they can unlock the tablet offline after idle lock. */
export function GuardPinSetupModal({ visible, userId, onDone, onDismiss }: GuardPinSetupModalProps) {
  const [step, setStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setStep('create');
      setFirstPin('');
      setConfirmPin('');
      setError('');
    }
  }, [visible]);

  const currentPin = step === 'create' ? firstPin : confirmPin;

  const handleDigit = async (digit: string) => {
    if (currentPin.length >= 4) return;
    const next = currentPin + digit;
    setError('');

    if (step === 'create') {
      setFirstPin(next);
      if (next.length === 4) {
        setTimeout(() => setStep('confirm'), 150);
      }
      return;
    }

    setConfirmPin(next);
    if (next.length === 4) {
      if (next === firstPin) {
        const saved = await appLockService.setPin(next, userId);
        if (saved) {
          onDone();
        } else {
          setError('Could not save PIN on this device. Please try again.');
          setConfirmPin('');
        }
      } else {
        setError('PINs did not match. Try again.');
        setTimeout(() => {
          setFirstPin('');
          setConfirmPin('');
          setStep('create');
        }, 500);
      }
    }
  };

  const handleDelete = () => {
    setError('');
    if (step === 'create') {
      setFirstPin((prev) => prev.slice(0, -1));
    } else {
      setConfirmPin((prev) => prev.slice(0, -1));
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="keypad-outline" size={28} color={GUARD_COLORS.accent} />
          </View>
          <Text style={styles.title}>
            {step === 'create' ? 'Set Offline Unlock PIN' : 'Confirm Unlock PIN'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 'create'
              ? 'If this tablet sits idle for 30 minutes, enter this 4-digit PIN to unlock it without internet.'
              : 'Re-enter your 4-digit PIN to confirm.'}
          </Text>

          <View style={styles.dots}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  currentPin.length > i && styles.dotFilled,
                  error ? styles.dotError : null,
                ]}
              />
            ))}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : <View style={styles.errorSpacer} />}

          <View style={styles.keypad}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
            ].map((row, idx) => (
              <View key={idx} style={styles.row}>
                {row.map((n) => (
                  <TouchableOpacity key={n} style={styles.key} onPress={() => void handleDigit(n)}>
                    <Text style={styles.keyText}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
            <View style={styles.row}>
              <View style={styles.keyPlaceholder} />
              <TouchableOpacity style={styles.key} onPress={() => void handleDigit('0')}>
                <Text style={styles.keyText}>0</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.key} onPress={handleDelete}>
                <Ionicons name="backspace-outline" size={22} color={COLORS.text} />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.skipBtn} onPress={onDismiss}>
            <Text style={styles.skipText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: GUARD_COLORS.accentLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: SPACING.md,
    lineHeight: 18,
  },
  dots: { flexDirection: 'row', gap: 14, marginBottom: 8 },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  dotFilled: { backgroundColor: GUARD_COLORS.accent, borderColor: GUARD_COLORS.accent },
  dotError: { backgroundColor: COLORS.error, borderColor: COLORS.error },
  error: { fontSize: 12, color: COLORS.error, fontWeight: '600', marginBottom: 8 },
  errorSpacer: { height: 24 },
  keypad: { width: '100%', gap: 10, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 16 },
  key: {
    width: 64,
    height: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyPlaceholder: { width: 64, height: 54 },
  keyText: { fontSize: 22, fontWeight: '600', color: COLORS.text },
  skipBtn: { marginTop: SPACING.md, paddingVertical: 8, paddingHorizontal: 16 },
  skipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
});
