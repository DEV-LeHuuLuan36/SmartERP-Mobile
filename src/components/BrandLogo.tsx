import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme/theme';

export const BrandLogo = () => (
  <View style={styles.wrapper} accessibilityLabel="SmartERP">
    <View style={styles.logoFrameOuter}>
      <View style={styles.logoFrameInner}>
        <Ionicons name="layers" size={34} color={colors.white} />
      </View>
    </View>
    <Text style={styles.wordmark}>
      Smart<Text style={styles.wordmarkAccent}>ERP</Text>
    </Text>
  </View>
);

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center' },
  logoFrameOuter: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 86,
    height: 86,
    borderRadius: radius.lg + 4,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.55)',
    backgroundColor: 'rgba(29, 78, 216, 0.28)',
  },
  logoFrameInner: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 66,
    height: 66,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    transform: [{ rotate: '-4deg' }],
  },
  wordmark: {
    marginTop: spacing.md,
    color: colors.white,
    fontSize: typography.xl,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  wordmarkAccent: { color: '#93C5FD', fontWeight: '900' },
});
