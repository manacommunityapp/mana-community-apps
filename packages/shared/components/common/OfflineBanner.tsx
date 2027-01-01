import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { offlineSyncService } from '@/services/offlineSyncService';
import { useAppTheme } from '@/context/ThemeContext';
import { DESIGN_TYPOGRAPHY, SPACING } from '@/constants/config';

export const OfflineBanner: React.FC = () => {
  const { palette } = useAppTheme();
  const [online, setOnline] = useState(offlineSyncService.isOnline);

  useEffect(() => {
    const unsub = offlineSyncService.onStatusChange((status) => {
      setOnline(status);
    });
    return unsub;
  }, []);

  if (online) return null;

  return (
    <View
      accessibilityRole="text"
      style={[
        styles.banner,
        { backgroundColor: palette.warningLight, borderBottomColor: palette.border },
      ]}
    >
      <Ionicons name="cloud-offline-outline" size={16} color={palette.onWarningContainer} />
      <Text style={[styles.bannerText, { color: palette.onWarningContainer }]}>
        Offline mode — cached data active
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    paddingVertical: 8,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bannerText: {
    ...DESIGN_TYPOGRAPHY.labelMd,
  },
});
