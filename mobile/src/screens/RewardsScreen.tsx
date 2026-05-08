import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { colors, spacing, radius, fontSize, shadow } from '../lib/theme';
import type { Rewards, RewardTransaction } from '../lib/supabase';

const TIERS = [
  { name: 'Bronze', min: 0, max: 499, color: '#b45309', bg: '#fef3c7' },
  { name: 'Silver', min: 500, max: 1999, color: '#6b7280', bg: '#f3f4f6' },
  { name: 'Gold', min: 2000, max: 4999, color: '#d97706', bg: '#fffbeb' },
  { name: 'Platinum', min: 5000, max: Infinity, color: '#0ea5e9', bg: '#e0f2fe' },
];

function getTier(points: number) {
  return TIERS.find(t => points >= t.min && points <= t.max) ?? TIERS[0];
}
function getNextTier(points: number) {
  const idx = TIERS.findIndex(t => points >= t.min && points <= t.max);
  return idx < TIERS.length - 1 ? TIERS[idx + 1] : null;
}

export default function RewardsScreen() {
  const { user } = useAuth();
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [transactions, setTransactions] = useState<RewardTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    async function load() {
      const [rewardsRes, txRes] = await Promise.all([
        supabase.from('rewards').select('*').eq('distributor_id', user!.id).maybeSingle(),
        supabase.from('reward_transactions').select('*').eq('distributor_id', user!.id).order('created_at', { ascending: false }).limit(30),
      ]);
      setRewards(rewardsRes.data);
      setTransactions(txRes.data ?? []);
      setLoading(false);
    }
    load();
  }, [user]);

  const total = rewards?.total_points ?? 0;
  const redeemed = rewards?.redeemed_points ?? 0;
  const available = total - redeemed;
  const tier = getTier(total);
  const nextTier = getNextTier(total);
  const progress = nextTier ? Math.min(100, ((total - tier.min) / (nextTier.min - tier.min)) * 100) : 100;

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>Rewards</Text>

        <View style={[styles.hero, { backgroundColor: tier.bg }]}>
          <View style={[styles.tierBadge, { backgroundColor: tier.color }]}>
            <Ionicons name="star" size={14} color={colors.white} />
            <Text style={styles.tierBadgeText}>{tier.name}</Text>
          </View>
          <Text style={[styles.pointsBig, { color: tier.color }]}>{available.toLocaleString()}</Text>
          <Text style={styles.pointsLabel}>Available Points</Text>
          <View style={styles.pointsMeta}>
            <Text style={styles.metaText}>Total earned: <Text style={styles.bold}>{total.toLocaleString()}</Text></Text>
            <Text style={styles.metaText}>Redeemed: <Text style={styles.bold}>{redeemed.toLocaleString()}</Text></Text>
          </View>
          {nextTier && (
            <View style={styles.progressSection}>
              <View style={styles.progressLabels}>
                <Text style={[styles.progressLabel, { color: tier.color }]}>{tier.name}</Text>
                <Text style={[styles.progressLabel, { color: tier.color }]}>{nextTier.name} at {nextTier.min.toLocaleString()} pts</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${progress}%` as any, backgroundColor: tier.color }]} />
              </View>
              <Text style={[styles.hint, { color: tier.color }]}>
                {(nextTier.min - total).toLocaleString()} more points to reach {nextTier.name}
              </Text>
            </View>
          )}
          {!nextTier && <Text style={[styles.tierMax, { color: tier.color }]}>You have reached the highest tier!</Text>}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>How Points Work</Text>
          {['Earn 1 point for every ₹1,000 in sales', 'Points are awarded automatically on every sale', 'Higher tiers unlock exclusive benefits'].map((rule, i) => (
            <View key={i} style={styles.ruleRow}>
              <Ionicons name="star" size={14} color={colors.accent} />
              <Text style={styles.ruleText}>{rule}</Text>
            </View>
          ))}
          <View style={styles.tierTable}>
            {TIERS.map(t => (
              <View key={t.name} style={[styles.tierRow, tier.name === t.name && styles.tierRowActive]}>
                <View style={[styles.dot, { backgroundColor: t.color }]} />
                <Text style={[styles.tierName, { color: t.color }]}>{t.name}</Text>
                <Text style={styles.tierRange}>{t.max === Infinity ? `${t.min.toLocaleString()}+ pts` : `${t.min.toLocaleString()} – ${t.max.toLocaleString()} pts`}</Text>
                {tier.name === t.name && <View style={[styles.curBadge, { backgroundColor: t.color }]}><Text style={styles.curBadgeText}>Current</Text></View>}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Points History</Text>
          {transactions.length === 0 ? (
            <Text style={styles.emptyText}>No transactions yet. Start selling to earn points!</Text>
          ) : transactions.map(tx => (
            <View key={tx.id} style={styles.txRow}>
              <View style={[styles.txDot, { backgroundColor: tx.points > 0 ? colors.success : colors.error }]} />
              <View style={styles.txInfo}>
                <Text style={styles.txReason}>{tx.reason}</Text>
                <Text style={styles.txDate}>{new Date(tx.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
              </View>
              <Text style={[styles.txPoints, { color: tx.points > 0 ? colors.success : colors.error }]}>
                {tx.points > 0 ? '+' : ''}{tx.points} pts
              </Text>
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
  pageTitle: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
  hero: { borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', marginBottom: spacing.md, ...shadow.sm },
  tierBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: 5, marginBottom: spacing.md },
  tierBadgeText: { color: colors.white, fontSize: fontSize.sm, fontWeight: '700' },
  pointsBig: { fontSize: 52, fontWeight: '900', lineHeight: 60 },
  pointsLabel: { fontSize: fontSize.sm, color: colors.textSecondary, marginBottom: spacing.sm },
  pointsMeta: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.md },
  metaText: { fontSize: fontSize.xs, color: colors.textSecondary },
  bold: { fontWeight: '700' },
  progressSection: { width: '100%' },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: fontSize.xs, fontWeight: '600' },
  track: { height: 8, backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
  hint: { fontSize: fontSize.xs, textAlign: 'center', marginTop: 6, fontWeight: '500' },
  tierMax: { fontSize: fontSize.sm, fontWeight: '700', textAlign: 'center', marginTop: spacing.sm },
  card: { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadow.sm },
  cardTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  ruleText: { fontSize: fontSize.sm, color: colors.textSecondary, flex: 1 },
  tierTable: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderLight },
  tierRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  tierRowActive: { backgroundColor: colors.borderLight, marginHorizontal: -spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tierName: { fontWeight: '700', fontSize: fontSize.sm, width: 60 },
  tierRange: { flex: 1, fontSize: fontSize.xs, color: colors.textSecondary },
  curBadge: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  curBadgeText: { fontSize: fontSize.xs, color: colors.white, fontWeight: '700' },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  txDot: { width: 8, height: 8, borderRadius: 4, marginRight: spacing.sm },
  txInfo: { flex: 1 },
  txReason: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text },
  txDate: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: 2 },
  txPoints: { fontSize: fontSize.sm, fontWeight: '700' },
  emptyText: { fontSize: fontSize.sm, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.md },
});
