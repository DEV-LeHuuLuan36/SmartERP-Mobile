import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { ScreenHeader } from '../components/ScreenHeader';
import type { AppTabParamList } from '../navigation/AppNavigator';
import { createInventorySlip, loadInventoryData, syncPendingInventory } from '../store/inventorySlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import type { InventoryTransactionType } from '../types/erp';
import { colors, radius, shadows, spacing, typography } from '../theme/theme';

type Props = BottomTabScreenProps<AppTabParamList, 'Inventory'>;
const categoryFilters = ['Tất cả', 'Văn phòng phẩm', 'Vật tư kho', 'Thiết bị văn phòng'] as const;
type CategoryFilter = (typeof categoryFilters)[number];

const normalizeSearchText = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const InventoryScreen = ({ route }: Props) => {
  const dispatch = useAppDispatch();
  const { products, logs, pendingCount, syncing, loading, error } = useAppSelector((state) => state.inventory);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('Tất cả');
  const [scannerVisible, setScannerVisible] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [formSku, setFormSku] = useState('');
  const [formType, setFormType] = useState<InventoryTransactionType>('IN');
  const [formQuantity, setFormQuantity] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formPhotoUri, setFormPhotoUri] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    void dispatch(loadInventoryData());
  }, [dispatch]);

  useEffect(() => {
    if (route.params?.openScanner) {
      const timer = setTimeout(() => setScannerVisible(true), 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [route.params?.openScanner]);

  const filteredProducts = useMemo(() => {
    const query = normalizeSearchText(search);
    return products.filter((product) => {
      const matchesSearch = !query
        || normalizeSearchText(product.sku).includes(query)
        || normalizeSearchText(product.name).includes(query);
      const matchesCategory = categoryFilter === 'Tất cả' || product.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [categoryFilter, products, search]);

  const selectSku = (sku: string): void => {
    setFormSku(sku);
    setSearch(sku);
  };

  const openSlipForSku = (sku: string): void => {
    const normalizedSku = sku.trim().toUpperCase();
    const product = products.find((item) => item.sku.toUpperCase() === normalizedSku);

    setScannerVisible(false);
    if (!product) {
      setSearch(normalizedSku);
      setFeedback(`Mã SKU "${normalizedSku}" không tồn tại trong danh mục sản phẩm.`);
      Alert.alert('Không tìm thấy SKU', `Mã "${normalizedSku}" chưa có trong danh mục ERP.`);
      return;
    }

    setSearch(product.sku);
    setCategoryFilter('Tất cả');
    setFormSku(product.sku);
    setFormType('IN');
    setFormQuantity('');
    setFormNote('');
    setFeedback(`Đã quét ${product.sku} — đã mở phiếu kho.`);
    setFormVisible(true);
  };

  const handleCreateSlip = async (): Promise<void> => {
    const quantity = Number(formQuantity);
    const normalizedSku = formSku.trim().toUpperCase();
    const product = products.find((item) => item.sku === normalizedSku);

    if (!normalizedSku || !product) {
      setFeedback('Vui lòng chọn một SKU hợp lệ.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setFeedback('Số lượng phải là số nguyên lớn hơn 0.');
      return;
    }
    if (formType === 'OUT' && quantity > product.quantity) {
      setFeedback(`Không thể xuất quá tồn kho hiện tại (${product.quantity}).`);
      return;
    }

    const result = await dispatch(createInventorySlip({ sku: normalizedSku, type: formType, quantity, note: formNote.trim(), photoUri: formPhotoUri }));
    if (createInventorySlip.fulfilled.match(result)) {
      setFormVisible(false);
      setFormQuantity('');
      setFormNote('');
      setFormPhotoUri(null);
      setFeedback('Đã lưu phiếu offline. Phiếu đang chờ đồng bộ.');
    } else {
      setFeedback((result.payload as string | undefined) ?? 'Không thể tạo phiếu.');
    }
  };

  const handleSync = async (): Promise<void> => {
    const result = await dispatch(syncPendingInventory());
    if (syncPendingInventory.fulfilled.match(result)) {
      setFeedback('Đã đồng bộ các phiếu tồn kho đang chờ.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScreenHeader
        title="Kho hàng"
        subtitle="Theo dõi tồn kho và phiếu nhập xuất"
        right={
          <View style={styles.pendingBadge}>
            <Ionicons name="cloud-upload-outline" size={15} color={colors.warning} />
            <Text style={styles.badgeText}>{pendingCount} PENDING</Text>
          </View>
        }
      />

      <View style={styles.body}>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color={colors.mutedText} />
          <TextInput
            accessibilityLabel="Tìm kiếm SKU hoặc tên sản phẩm"
            testID="inventory-search"
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm SKU hoặc tên sản phẩm"
            placeholderTextColor={colors.mutedText}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable accessibilityLabel="Xóa từ khóa tìm kiếm" testID="inventory-search-clear" onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={20} color={colors.mutedText} />
            </Pressable>
          ) : null}
        </View>
        <Pressable accessibilityLabel="Quét mã SKU" testID="inventory-scan" onPress={() => setScannerVisible(true)} style={styles.scanButton}>
          <Ionicons name="qr-code-outline" size={20} color={colors.white} />
          <Text style={styles.scanButtonText}>Quét</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}
      >
        {categoryFilters.map((filter) => (
          <Pressable key={filter} onPress={() => setCategoryFilter(filter)} style={[styles.filterChip, categoryFilter === filter && styles.filterChipActive]}>
            <Text style={categoryFilter === filter ? styles.filterTextActive : styles.filterText}>{filter}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.toolbar}>
        <Pressable accessibilityLabel="Tạo phiếu nhập xuất kho" testID="inventory-create" onPress={() => { setFormSku(products[0]?.sku ?? ''); setFormVisible(true); }} style={styles.primaryButton}>
          <Ionicons name="add-circle-outline" size={19} color={colors.white} />
          <Text style={styles.primaryButtonText}>Tạo phiếu</Text>
        </Pressable>
        <Pressable accessibilityLabel="Đồng bộ tồn kho" testID="inventory-sync" disabled={syncing} onPress={() => void handleSync()} style={[styles.secondaryButton, syncing && styles.disabled]}>
          <Ionicons name="cloud-upload-outline" size={18} color={colors.primary} />
          <Text style={styles.secondaryButtonText}>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}</Text>
        </Pressable>
      </View>

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {loading && !products.length ? (
        <View style={styles.centered}><ActivityIndicator color={colors.accent} /><Text style={styles.muted}>Đang tải tồn kho...</Text></View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.sku}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.empty}>Không tìm thấy sản phẩm phù hợp.</Text>}
          renderItem={({ item }) => (
            <Pressable accessibilityLabel={`Chọn sản phẩm ${item.name}`} onPress={() => selectSku(item.sku)} style={styles.productCard}>
              <View style={styles.productIcon}><Ionicons name="cube-outline" size={22} color={colors.accent} /></View>
              <View style={styles.productInfo}>
                <Text style={styles.sku}>{item.sku}</Text>
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.category}>{item.category} · {item.unit}</Text>
              </View>
              <View style={styles.quantityBox}><Text style={styles.quantity}>{item.quantity}</Text><Text style={styles.quantityUnit}>{item.unit}</Text></View>
            </Pressable>
          )}
          ListFooterComponent={
            <View>
              <Text style={styles.sectionTitle}>Phiếu gần đây</Text>
              {logs.length ? logs.map((log) => (
                <View key={log.id} style={styles.logRow}>
                  <View style={styles.logIcon}><Ionicons name={log.type === 'IN' ? 'arrow-down-outline' : 'arrow-up-outline'} size={18} color={log.type === 'IN' ? colors.success : colors.error} /></View>
                  <View style={styles.logInfo}><Text style={styles.logTitle}>{log.type === 'IN' ? 'Nhập kho' : 'Xuất kho'} · {log.sku}</Text><Text style={styles.category}>{log.note || 'Không có ghi chú'}</Text></View>
                  <View style={styles.logRight}><Text style={log.type === 'IN' ? styles.inText : styles.outText}>{log.type === 'IN' ? '+' : '-'}{log.quantity}</Text><Text style={[styles.syncText, log.sync_status === 'SYNCED' ? styles.syncedText : styles.pendingText]}>{log.sync_status}</Text></View>
                </View>
              )) : <Text style={styles.empty}>Chưa có phiếu kho.</Text>}
            </View>
          }
        />
      )}
      </View>

      <BarcodeScannerModal
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
        onScan={(sku) => {
          if (formVisible) {
            const normalizedSku = sku.trim().toUpperCase();
            const product = products.find((item) => item.sku.toUpperCase() === normalizedSku);
            if (product) {
              setFormSku(product.sku);
              setSearch(product.sku);
              setFeedback(`Đã điền SKU ${product.sku} vào phiếu.`);
              setScannerVisible(false);
            } else {
              openSlipForSku(sku);
            }
          } else {
            openSlipForSku(sku);
          }
        }}
        onPhotoTaken={(uri) => { setFormPhotoUri(uri); setScannerVisible(false); }}
      />

      <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.formCard}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.formHeader}><View><Text style={styles.formTitle}>Tạo phiếu kho</Text><Text style={styles.formSubtitle}>Lưu offline và đồng bộ sau</Text></View><Pressable onPress={() => setFormVisible(false)}><Ionicons name="close" size={24} color={colors.mutedText} /></Pressable></View>
              <Text style={styles.label}>SKU</Text>
              <View style={styles.inlineInput}>
                <TextInput accessibilityLabel="SKU phiếu kho" testID="inventory-slip-sku" value={formSku} onChangeText={setFormSku} autoCapitalize="characters" placeholder="Chọn SKU" placeholderTextColor={colors.mutedText} style={styles.formInput} />
                <Pressable accessibilityLabel="Quét SKU cho phiếu" testID="inventory-slip-scan" onPress={() => setScannerVisible(true)} style={styles.smallButton}><Ionicons name="qr-code-outline" size={19} color={colors.white} /><Text style={styles.smallButtonText}>Quét</Text></Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>{products.map((product) => <Pressable key={product.sku} onPress={() => setFormSku(product.sku)} style={[styles.chip, formSku === product.sku && styles.selectedChip]}><Text style={formSku === product.sku ? styles.selectedChipText : styles.chipText}>{product.sku}</Text></Pressable>)}</ScrollView>
              <Text style={styles.label}>Loại phiếu</Text>
              <View style={styles.typeRow}>{(['IN', 'OUT'] as const).map((type) => <Pressable key={type} accessibilityLabel={type === 'IN' ? 'Chọn phiếu nhập' : 'Chọn phiếu xuất'} testID={`inventory-type-${type}`} onPress={() => setFormType(type)} style={[styles.typeButton, formType === type && styles.selectedType]}><Ionicons name={type === 'IN' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'} size={19} color={formType === type ? colors.accent : colors.mutedText} /><Text style={formType === type ? styles.selectedTypeText : styles.typeText}>{type === 'IN' ? 'Nhập kho' : 'Xuất kho'}</Text></Pressable>)}</View>
              <Text style={styles.label}>Số lượng</Text>
              <TextInput accessibilityLabel="Số lượng phiếu kho" testID="inventory-slip-quantity" value={formQuantity} onChangeText={setFormQuantity} keyboardType="number-pad" placeholder="Ví dụ: 10" placeholderTextColor={colors.mutedText} style={styles.formInput} />
              <Text style={styles.label}>Ghi chú</Text>
              <TextInput accessibilityLabel="Ghi chú phiếu kho" testID="inventory-slip-note" value={formNote} onChangeText={setFormNote} placeholder="Nhập ghi chú (không bắt buộc)" placeholderTextColor={colors.mutedText} style={[styles.formInput, styles.multiline]} multiline />
              {formPhotoUri ? <Image source={{ uri: formPhotoUri }} style={styles.photoPreview} /> : null}
              {feedback ? <Text style={styles.error}>{feedback}</Text> : null}
              <Pressable accessibilityLabel="Chụp ảnh đính kèm phiếu" testID="inventory-slip-photo" onPress={() => setScannerVisible(true)} style={styles.secondaryButton}><Ionicons name="camera-outline" size={19} color={colors.primary} /><Text style={styles.secondaryButtonText}>Chụp ảnh biên bản</Text></Pressable>
              <Pressable accessibilityLabel="Lưu phiếu kho" testID="inventory-slip-submit" onPress={() => void handleCreateSlip()} style={styles.primaryButton}><Ionicons name="save-outline" size={19} color={colors.white} /><Text style={styles.primaryButtonText}>Lưu phiếu offline</Text></Pressable>
              <Pressable accessibilityLabel="Hủy tạo phiếu" testID="inventory-slip-cancel" onPress={() => setFormVisible(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Hủy</Text></Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, backgroundColor: colors.background, paddingTop: spacing.md },
  pendingBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, backgroundColor: '#FEF3C7', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  badgeText: { color: colors.warning, fontSize: typography.xs, fontWeight: '900' },
  searchRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, color: colors.text, paddingHorizontal: spacing.sm, paddingVertical: spacing.md },
  scanButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: radius.md, backgroundColor: colors.primary, paddingHorizontal: spacing.md },
  scanButtonText: { color: colors.white, fontWeight: '800' },
  filterScroll: { marginBottom: spacing.md },
  filterContent: { paddingHorizontal: spacing.lg, paddingVertical: 4, gap: 8, alignItems: 'center' },
  filterChip: { alignItems: 'center', justifyContent: 'center', minHeight: 40, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  filterChipActive: { borderColor: colors.accent, backgroundColor: colors.pastelBlue },
  filterText: { color: colors.mutedText, fontSize: typography.xs, fontWeight: '700', includeFontPadding: false },
  filterTextActive: { color: colors.accent, fontSize: typography.xs, fontWeight: '800', includeFontPadding: false },
  toolbar: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
  primaryButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, backgroundColor: colors.accent, padding: spacing.md },
  primaryButtonText: { color: colors.white, fontWeight: '800' },
  secondaryButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: spacing.md },
  secondaryButtonText: { color: colors.primary, fontWeight: '800' },
  feedback: { marginHorizontal: spacing.lg, marginTop: spacing.md, color: colors.success, fontSize: typography.sm },
  error: { marginTop: spacing.md, color: colors.error, fontSize: typography.sm },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  muted: { marginTop: spacing.md, color: colors.mutedText },
  listContent: { padding: spacing.lg, paddingBottom: 32 },
  empty: { paddingVertical: spacing.xl, color: colors.mutedText, textAlign: 'center' },
  productCard: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.md, ...shadows.card },
  productIcon: { alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.pastelBlue, marginRight: spacing.md },
  productInfo: { flex: 1 },
  sku: { color: colors.accent, fontSize: typography.xs, fontWeight: '900' },
  productName: { marginTop: spacing.xs, color: colors.primary, fontSize: typography.md, fontWeight: '700' },
  category: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.xs },
  quantityBox: { alignItems: 'flex-end', marginLeft: spacing.sm },
  quantity: { color: colors.primary, fontSize: typography.xl, fontWeight: '900' },
  quantityUnit: { color: colors.mutedText, fontSize: typography.xs },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.md, color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  logRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.md },
  logIcon: { alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: radius.pill, backgroundColor: '#F8FAFC', marginRight: spacing.sm },
  logInfo: { flex: 1 },
  logTitle: { color: colors.primary, fontSize: typography.sm, fontWeight: '700' },
  logRight: { alignItems: 'flex-end' },
  inText: { color: colors.success, fontWeight: '900' },
  outText: { color: colors.error, fontWeight: '900' },
  syncText: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.xs, fontWeight: '800' },
  syncedText: { color: colors.success },
  pendingText: { color: colors.warning },
  disabled: { opacity: 0.55 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  formCard: { maxHeight: '90%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.xl },
  formHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  formTitle: { color: colors.primary, fontSize: typography.xl, fontWeight: '900' },
  formSubtitle: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.sm },
  label: { marginTop: spacing.md, marginBottom: spacing.sm, color: colors.primary, fontSize: typography.sm, fontWeight: '700' },
  inlineInput: { flexDirection: 'row', gap: spacing.sm },
  formInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  smallButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: radius.md, backgroundColor: colors.primary, paddingHorizontal: spacing.md },
  smallButtonText: { color: colors.white, fontWeight: '800' },
  chips: { marginTop: spacing.md },
  chip: { marginRight: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  selectedChip: { borderColor: colors.accent, backgroundColor: colors.pastelBlue },
  chipText: { color: colors.mutedText, fontSize: typography.xs },
  selectedChipText: { color: colors.accent, fontSize: typography.xs, fontWeight: '800' },
  typeRow: { flexDirection: 'row', gap: spacing.md },
  typeButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md },
  selectedType: { borderColor: colors.accent, backgroundColor: colors.pastelBlue },
  typeText: { color: colors.mutedText, fontWeight: '700' },
  selectedTypeText: { color: colors.accent, fontWeight: '800' },
  photoPreview: { width: 72, height: 72, marginTop: spacing.md, borderRadius: radius.md },
  cancelButton: { alignItems: 'center', padding: spacing.lg },
  cancelText: { color: colors.mutedText, fontWeight: '700' },
});
