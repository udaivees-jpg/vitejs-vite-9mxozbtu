import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Modal, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { validateSaleData, sanitizeInput } from '../lib/security';
import { colors, spacing, radius, fontSize, shadow } from '../lib/theme';
import type { Sale } from '../lib/supabase';

type Filter = 'all' | 'month' | 'week';

function formatINR(amount: number) {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export default function SalesScreen() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const fetchSales = async () => {
    if (!user) return;
    const { data } = await supabase.from('sales').select('*').eq('distributor_id', user.id).order('sale_date', { ascending: false });
    setSales(data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchSales(); }, [user]);

  const handleAddSale = async () => {
    if (!user) return;
    const saleData = { amount: parseFloat(amount), description: sanitizeInput(description, 500), sale_date: saleDate };
    if (!validateSaleData(saleData)) { Alert.alert('Error', 'Invalid sale data. Check the amount and date.'); return; }
    setSubmitting(true);
    const { error } = await supabase.from('sales').insert({ distributor_id: user.id, ...saleData });
    if (error) Alert.alert('Error', error.message);
    else { setShowForm(false); setAmount(''); setDescription(''); setSaleDate(new Date().toISOString().slice(0, 10)); await fetchSales(); }
    setSubmitting(false);
  };

  const filtered = sales.filter(s => {
    if (filter === 'all') return true;
    const now = new Date(); const d = new Date(s.sale_date);
    if (filter === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7);
    return d >= weekAgo;
  });

  const filteredTotal = filtered.reduce((sum, s) => sum + Number(s.amount), 0);
  const estimatedPts = amount && parseFloat(amount) >= 1000 ? Math.floor(parseFloat(amount) / 1000) : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>My Sales</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowForm(true)}>
          <Ionicons name="add" size={18} color={colors.white} />
          <Text style={styles.addBtnText}>Add Sale</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        {(['all', 'month', 'week'] as Filter[]).map(f => (
          <TouchableOpacity key={f} style={[styles.filterBtn, filter === f && styles.filterBtnActive]} onPress={() => setFilter(f)}>
            <Text style={[styles.filterBtnText, filter === f && styles.filterBtnTextActive]}>
              {f === 'all' ? 'All Time' : f === 'month' ? 'This Month' : 'This Week'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.summaryBar}>
        <Text style={styles.summaryCount}>{filtered.length} sales</Text>
        <Text style={styles.summaryTotal}>{formatINR(filteredTotal)}</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="receipt-outline" size={52} color={colors.border} />
          <Text style={styles.emptyText}>No sales found for this period.</Text>
          <TouchableOpacity style={styles.btnPrimary} onPress={() => setShowForm(true)}>
            <Text style={styles.btnPrimaryText}>Record First Sale</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {filtered.map(sale => (
            <View key={sale.id} style={styles.saleCard}>
              <View style={styles.saleIcon}><Ionicons name="trending-up" size={20} color={colors.primary} /></View>
              <View style={styles.saleInfo}>
                <Text style={styles.saleDesc} numberOfLines={1}>{sale.description || 'Sale'}</Text>
                <Text style={styles.saleDate}>{new Date(sale.sale_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
              </View>
              <View style={styles.saleRight}>
                <Text style={styles.saleAmount}>{formatINR(Number(sale.amount))}</Text>
                {Math.floor(Number(sale.amount) / 1000) > 0 && <Text style={styles.salePts}>+{Math.floor(Number(sale.amount) / 1000)} pts</Text>}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={styles.overlay}>
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Record New Sale</Text>
                <TouchableOpacity onPress={() => setShowForm(false)}><Ionicons name="close" size={24} color={colors.textSecondary} /></TouchableOpacity>
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Amount (₹)</Text>
                <TextInput style={styles.input} value={amount} onChangeText={setAmount} placeholder="e.g. 15000" keyboardType="numeric" placeholderTextColor={colors.textMuted} />
                {estimatedPts > 0 && <Text style={styles.ptsHint}>+{estimatedPts} reward points</Text>}
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Description</Text>
                <TextInput style={styles.input} value={description} onChangeText={setDescription} placeholder="Product name or order ID" placeholderTextColor={colors.textMuted} />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Sale Date (YYYY-MM-DD)</Text>
                <TextInput style={styles.input} value={saleDate} onChangeText={setSaleDate} placeholder="2026-05-08" placeholderTextColor={colors.textMuted} />
              </View>
              <TouchableOpacity style={styles.btnPrimary} onPress={handleAddSale} disabled={submitting}>
                {submitting ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnPrimaryText}>Record Sale</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 8, gap: 4 },
  addBtnText: { color: colors.white, fontSize: fontSize.sm, fontWeight: '700' },
  filterRow: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.xs, marginBottom: spacing.sm },
  filterBtn: { flex: 1, paddingVertical: 7, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  filterBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterBtnText: { fontSize: fontSize.xs, fontWeight: '600', color: colors.textSecondary },
  filterBtnTextActive: { color: colors.white },
  summaryBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  summaryCount: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '500' },
  summaryTotal: { fontSize: fontSize.sm, fontWeight: '700', color: colors.text },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  saleCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, ...shadow.sm },
  saleIcon: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.primaryLight, justifyContent: 'center', alignItems: 'center', marginRight: spacing.sm },
  saleInfo: { flex: 1 },
  saleDesc: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  saleDate: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  saleRight: { alignItems: 'flex-end' },
  saleAmount: { fontSize: fontSize.sm, fontWeight: '700', color: colors.text },
  salePts: { fontSize: fontSize.xs, color: colors.success, fontWeight: '600', marginTop: 2 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  emptyText: { fontSize: fontSize.sm, color: colors.textSecondary },
  btnPrimary: { backgroundColor: colors.primary, borderRadius: radius.sm, paddingVertical: 14, alignItems: 'center', marginTop: spacing.sm },
  btnPrimaryText: { color: colors.white, fontSize: fontSize.md, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  sheetTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  formGroup: { marginBottom: spacing.md },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: fontSize.md, color: colors.text },
  ptsHint: { fontSize: fontSize.xs, color: colors.success, fontWeight: '600', marginTop: 4 },
});
