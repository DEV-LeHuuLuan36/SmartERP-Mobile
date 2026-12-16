import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme/theme';

interface BarcodeScannerModalProps { visible: boolean; onClose: () => void; onScan?: (sku: string) => void; onPhotoTaken?: (photoUri: string) => void; title?: string }

export const BarcodeScannerModal = ({ visible, onClose, onScan, onPhotoTaken, title = 'Quét mã SKU' }: BarcodeScannerModalProps) => {
  const cameraRef = useRef<CameraView | null>(null);
  const scanLockedRef = useRef(false);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => () => { if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current); }, []);
  useEffect(() => { if (!visible) scanLockedRef.current = false; }, [visible]);

  const handleBarcodeScanned = (result: { data: string }): void => {
    const sku = result.data.trim();
    if (!sku || scanLockedRef.current) return;
    scanLockedRef.current = true;
    onScan?.(sku);
    unlockTimerRef.current = setTimeout(() => { scanLockedRef.current = false; }, 1200);
  };

  const handleTakePicture = async (): Promise<void> => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    try {
      setCapturing(true);
      const picture = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (picture?.uri) onPhotoTaken?.(picture.uri);
    } finally { setCapturing(false); }
  };

  const content = !permission ? (
    <View style={styles.centered}><Ionicons name="camera-outline" size={42} color={colors.accent} /><ActivityIndicator color={colors.accent} /><Text style={styles.message}>Đang kiểm tra quyền Camera...</Text></View>
  ) : !permission.granted ? (
    <View style={styles.centered}><View style={styles.permissionIcon}><Ionicons name="camera-outline" size={30} color={colors.accent} /></View><Text style={styles.title}>Cần quyền Camera</Text><Text style={styles.message}>Hãy cấp quyền Camera để quét SKU hoặc chụp ảnh biên bản.</Text><Pressable accessibilityLabel="Cấp quyền camera" testID="camera-request-permission" onPress={() => void requestPermission()} style={styles.primaryButton}><Ionicons name="lock-open-outline" size={19} color={colors.white} /><Text style={styles.primaryButtonText}>Cấp quyền Camera</Text></Pressable><Pressable accessibilityLabel="Đóng camera" testID="camera-close" onPress={onClose} style={styles.secondaryButton}><Ionicons name="close" size={19} color={colors.primary} /><Text style={styles.secondaryButtonText}>Đóng</Text></Pressable></View>
  ) : (
    <View style={styles.cameraContainer}>
      <StatusBar style="light" />
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setCameraReady(true)} onBarcodeScanned={handleBarcodeScanned} barcodeScannerSettings={{ barcodeTypes: ['qr', 'ean13', 'code128'] }} />
      <View style={styles.overlay}><View style={styles.topBar}><Pressable accessibilityLabel="Đóng cửa sổ camera" testID="camera-close" onPress={onClose} style={styles.closeButton}><Ionicons name="close" size={23} color={colors.white} /></Pressable><Text style={styles.overlayTitle}>{title}</Text><View style={styles.closeButtonPlaceholder} /></View><View style={styles.scanArea}><Text style={styles.scanGuide}>Đưa mã QR / Barcode vào khung để quét tự động</Text><View style={styles.scanFrame}><View style={[styles.corner, styles.cornerTopLeft]} /><View style={[styles.corner, styles.cornerTopRight]} /><View style={[styles.corner, styles.cornerBottomLeft]} /><View style={[styles.corner, styles.cornerBottomRight]} /></View></View><View style={styles.actions}><Pressable accessibilityLabel="Chụp ảnh biên bản" testID="camera-take-picture" disabled={!cameraReady || capturing} onPress={() => void handleTakePicture()} style={[styles.primaryButton, (!cameraReady || capturing) && styles.disabled]}><Ionicons name="camera-outline" size={20} color={colors.white} /><Text style={styles.primaryButtonText}>{capturing ? 'Đang chụp...' : 'Chụp ảnh'}</Text></Pressable><Pressable accessibilityLabel="Đóng cửa sổ camera" testID="camera-close" onPress={onClose} style={styles.secondaryButton}><Ionicons name="close-circle-outline" size={20} color={colors.primary} /><Text style={styles.secondaryButtonText}>Đóng</Text></Pressable></View></View>
    </View>
  );
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>{content}</Modal>;
};

const styles = StyleSheet.create({
  cameraContainer: { flex: 1, backgroundColor: colors.primary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: spacing.xl },
  permissionIcon: { alignItems: 'center', justifyContent: 'center', width: 68, height: 68, borderRadius: radius.pill, backgroundColor: colors.pastelBlue, marginBottom: spacing.lg },
  overlay: { flex: 1, justifyContent: 'space-between', padding: spacing.xl, backgroundColor: 'rgba(15, 23, 42, 0.3)' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overlayTitle: { color: colors.white, fontSize: typography.lg, fontWeight: '800', textAlign: 'center' },
  closeButton: { alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: radius.pill, backgroundColor: 'rgba(15,23,42,0.55)' },
  closeButtonPlaceholder: { width: 42, height: 42 },
  scanArea: { alignItems: 'center' },
  scanGuide: { marginBottom: spacing.lg, color: colors.white, fontSize: typography.sm, fontWeight: '700', textAlign: 'center' },
  scanFrame: { position: 'relative', width: '78%', aspectRatio: 1, borderRadius: radius.lg },
  corner: { position: 'absolute', width: 32, height: 32, borderColor: '#60A5FA' },
  cornerTopLeft: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: radius.md },
  cornerTopRight: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: radius.md },
  cornerBottomLeft: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: radius.md },
  cornerBottomRight: { right: 0, bottom: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: radius.md },
  actions: { gap: spacing.md },
  title: { marginTop: spacing.md, color: colors.primary, fontSize: typography.xl, fontWeight: '800' },
  message: { marginTop: spacing.md, color: colors.mutedText, fontSize: typography.md, textAlign: 'center' },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 190, marginTop: spacing.lg, borderRadius: radius.md, backgroundColor: colors.accent, padding: spacing.md },
  primaryButtonText: { color: colors.white, fontWeight: '800' },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 190, marginTop: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: spacing.md },
  secondaryButtonText: { color: colors.primary, fontWeight: '800' },
  disabled: { opacity: 0.55 },
});
