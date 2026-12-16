import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, spacing, typography } from '../theme/theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const ScreenHeader = ({ title, subtitle, icon, right, style }: ScreenHeaderProps) => (
  <View style={[styles.header, style]}>
    <View style={styles.copy}>
      <Text style={styles.eyebrow}>SMARTERP MOBILE</Text>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
    {right ?? (icon ? (
      <View style={styles.icon}>
        <Ionicons name={icon} size={22} color={colors.accent} />
      </View>
    ) : null)}
  </View>
);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  copy: { flex: 1 },
  eyebrow: { color: colors.accent, fontSize: typography.xs, fontWeight: '900', letterSpacing: 1 },
  title: { marginTop: spacing.xs, color: colors.primary, fontSize: typography.xl, fontWeight: '900' },
  subtitle: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.sm },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: colors.pastelBlue,
  },
});
