import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo } from '../components/BrandLogo';
import { clearAuthError, login } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { colors, radius, shadows, spacing, typography } from '../theme/theme';

export const LoginScreen = () => {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((state) => state.auth);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (): Promise<void> => {
    dispatch(clearAuthError());
    await dispatch(login({ username, password }));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.brandBlock}>
          <BrandLogo />
          <Text style={styles.subtitle}>Vận hành ERP mọi lúc, kể cả khi offline</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View>
              <Text style={styles.cardTitle}>Chào mừng trở lại</Text>
              <Text style={styles.cardSubtitle}>Đăng nhập để tiếp tục vận hành</Text>
            </View>
            <Ionicons name="shield-checkmark-outline" size={24} color={colors.accent} />
          </View>

          <Text style={styles.label}>Tên đăng nhập</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="person-outline" size={20} color={colors.mutedText} />
            <TextInput
              accessibilityLabel="Tên đăng nhập"
              testID="login-username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="Nhập tên đăng nhập"
              placeholderTextColor={colors.mutedText}
              style={styles.input}
            />
          </View>

          <Text style={styles.label}>Mật khẩu</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={20} color={colors.mutedText} />
            <TextInput
              accessibilityLabel="Mật khẩu"
              testID="login-password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholder="Nhập mật khẩu"
              placeholderTextColor={colors.mutedText}
              style={styles.input}
            />
            <Pressable
              accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              testID="login-password-toggle"
              hitSlop={8}
              onPress={() => setShowPassword((current) => !current)}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.mutedText}
              />
            </Pressable>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            accessibilityLabel="Đăng nhập SmartERP"
            testID="login-submit"
            disabled={loading}
            onPress={() => void handleLogin()}
            style={[styles.button, loading && styles.disabled]}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Text style={styles.buttonText}>Đăng nhập</Text>
                <Ionicons name="arrow-forward" size={20} color={colors.white} />
              </>
            )}
          </Pressable>

          <View style={styles.demoHintRow}>
            <Ionicons name="information-circle-outline" size={16} color={colors.mutedText} />
            <Text style={styles.demoHint}>Demo: admin / 123456</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.primary },
  container: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  brandBlock: { alignItems: 'center', marginBottom: spacing.xxl },
  subtitle: {
    marginTop: spacing.lg,
    color: '#CBD5E1',
    fontSize: typography.sm,
    textAlign: 'center',
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.xl,
    ...shadows.floating,
  },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.xl },
  cardTitle: { color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  cardSubtitle: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.sm },
  label: { marginBottom: spacing.sm, color: colors.primary, fontSize: typography.sm, fontWeight: '700' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, color: colors.text, fontSize: typography.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.md },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    padding: spacing.md,
  },
  disabled: { opacity: 0.6 },
  buttonText: { color: colors.white, fontSize: typography.md, fontWeight: '800' },
  demoHintRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.md },
  demoHint: { color: colors.mutedText, fontSize: typography.sm },
  error: { marginBottom: spacing.md, color: colors.error, fontSize: typography.sm },
});
