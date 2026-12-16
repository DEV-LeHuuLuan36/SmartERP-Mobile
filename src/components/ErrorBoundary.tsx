import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme/theme';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (__DEV__) {
      console.error('SmartERP runtime error', error, errorInfo);
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <Text style={styles.title}>Đã xảy ra lỗi</Text>
        <Text style={styles.description}>
          Ứng dụng gặp sự cố tạm thời. Bạn có thể thử tải lại màn hình.
        </Text>
        {__DEV__ && this.state.errorMessage ? (
          <Text style={styles.debug}>{this.state.errorMessage}</Text>
        ) : null}
        <Pressable
          accessibilityLabel="Thử tải lại ứng dụng"
          testID="error-boundary-retry"
          onPress={this.handleRetry}
          style={styles.button}
        >
          <Text style={styles.buttonText}>Thử lại</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  title: {
    color: colors.primary,
    fontSize: typography.xl,
    fontWeight: '800',
  },
  description: {
    marginTop: spacing.md,
    color: colors.mutedText,
    fontSize: typography.md,
    textAlign: 'center',
  },
  debug: {
    marginTop: spacing.md,
    color: colors.error,
    fontSize: typography.sm,
    textAlign: 'center',
  },
  button: {
    marginTop: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  buttonText: {
    color: colors.white,
    fontSize: typography.md,
    fontWeight: '700',
  },
});
