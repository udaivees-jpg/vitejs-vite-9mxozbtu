import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { colors, spacing, radius, fontSize, shadow } from '../lib/theme';
import type { Profile, Sale, Rewards } from '../lib/supabase';

type MonthlySale = { month: string; total: number };

function formatINR(amount: number) {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

const BAR_MAX_HEIGHT = 80;

export default function DashboardScreen() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlySale[]>([]);
  const [totalSales, setTotalSales] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    async function load() {
      const [profileRes, rewardsRes, salesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user!.id).maybeSingle(),
        supabase.from('rewards').select('*').eq('distributor_id', user!.id).maybeSingle(),
        supabase.from('sales').select('*').eq('distributor_id', user!.id).order('sale_date', { ascending: false }),
      ]);
      setProfile(profileRes.data);
      setRewards(rewardsRes.data);
      const allSales: Sale[] = salesRes.data ?? [];
      setRecentSales(allSales.slice(0, 5));
      setTotalSales(allSales.reduce((sum, s) => sum + Number(s.amount), 0));
      const now = new Date();
      const months: MonthlySale[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toLocaleDateString('en-IN', { month: 'short' });
        const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
        const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
        const total = allSales
          .filter(s => s.sale_date >= monthStart && s.sale_date <= monthEnd)
          .reduce((sum, s) => sum + Number(s.amount), 0);
        months.push({ month: key, total });
      }
      setMonthlyData(months);
      setLoading(false);
    }
    load();
  }, [user]);

  const availablePoints = (rewards?.total_points ?? 0) - (rewards?.redeemed_points ?? 0);
  const maxTotal = Math.max(...monthlyData.map(m => m.total), 1);

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back</Text>
            <Text style={styles.name}>{profile?.full_name || user?.email}</Text>
          </View>
          {profile?.region ? (
            <View style={styles.regionBadge}><Text style={styles.regionText}>{profile.region}</Text></View>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: '#eff6ff' }]}>
            <Text style={styles.statLabel}>Total Sales</Text>
            <Text style={styles.statValue}>{formatINR(totalSales)}</Text>
            <Text style={styles.statSub}>{recentSales.length} transactions</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#fffbeb' }]}>
            <Text style={styles.statLabel}>Reward Points</Text>
            <Text style={styles.statValue}>{availablePoints.toLocaleString()}</Text>
            <Text style={styles.statSub}>Available to redeem</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sales — Last 6 Months</Text>
          <View style={styles.chart}>
            {monthlyData.map((m, i) => {
              const barH = Math.max(4, (m.total / maxTotal) * BAR_MAX_HEIGHT);
              return (
                <View key={i} style={styles.barCol}>
                  <Text style={styles.barValue}>{m.total >= 1000 ? `${Math.round(m.total / 1000)}k` : m.total > 0 ? String(m.total) : ''}</Text>
                  <View style={[styles.bar, { height: barH }]} />
                  <Text style={styles.barLabel}>{m.month}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Sales</Text>
          {recentSales.length === 0 ? (
            <Text style={styles.emptyText}>No sales recorded yet.</Text>
          ) : recentSales.map(sale => (
            <View key={sale.id} style={styles.saleRow}>
              <View style={styles.saleInfo}>
                <Text style={styles.saleDesc} numberOfLines={1}>{sale.description || 'Sale'}</Text>
                <Text style={styles.saleDate}>{new Date(sale.sale_date).toLocaleDateString('en-IN')}</Text>
              </View>
              <View style={styles.saleRight}>
                <Text style={styles.saleAmount}>{formatINR(Number(sale.amount))}</Text>
                {Math.floor(Number(sale.amount) / 1000) > 0 && (
                  <Text style={styles.salePts}>+{Math.floor(Number(sale.amount) / 1000)} pts</Text>
                )}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.lg },
  greeting: { fontSize: fontSize.sm, color: colors.textSecondary },
  name: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text, marginTop: 2 },
  regionBadge: { backgroundColor: colors.primaryLight, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.full },
  regionText: { fontSize: fontSize.xs, color: colors.primary, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  statCard: { flex: 1, borderRadius: radius.md, padding: spacing.md, ...shadow.sm },
  statLabel: { fontSize: fontSize.xs, fontWeight: '600', color: colors.textSecondary, marginBottom: 4 },
  statValue: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text },
  statSub: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  card: { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadow.sm },
  cardTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 110, paddingTop: spacing.sm },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '60%', backgroundColor: colors.primary, borderRadius: 4 },
  barLabel: { fontSize: 10, color: colors.textMuted, marginTop: 4 },
  barValue: { fontSize: 9, color: colors.textSecondary, marginBottom: 2 },
  saleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderLight },
  saleInfo: { flex: 1, marginRight: spacing.sm },
  saleDesc: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  saleDate: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  saleRight: { alignItems: 'flex-end' },
  saleAmount: { fontSize: fontSize.sm, fontWeight: '700', color: colors.text },
  salePts: { fontSize: fontSize.xs, color: colors.success, fontWeight: '600', marginTop: 2 },
  emptyText: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.md },
});
