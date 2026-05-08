import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { validateProfileData, validatePhone, sanitizeInput } from '../lib/security';
import { colors, spacing, radius, fontSize, shadow } from '../lib/theme';
import type { Profile } from '../lib/supabase';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (data) { setProfile(data); setFullName(data.full_name || ''); setPhone(data.phone || ''); setRegion(data.region || ''); }
      setLoading(false);
    });
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    const sanitizedName = sanitizeInput(fullName, 100);
    const sanitizedRegion = sanitizeInput(region, 100);
    const profileData = { full_name: sanitizedName, phone: phone || '', region: sanitizedRegion };
    if (!validateProfileData(profileData)) { Alert.alert('Error', 'Invalid profile data. Check name and phone format.'); return; }
    if (phone && !validatePhone(phone)) { Alert.alert('Error', 'Invalid phone number. Include country code (e.g., +91).'); return; }
    setSaving(true);
    const { error } = await supabase.from('profiles').upsert({ id: user.id, ...profileData });
    if (error) Alert.alert('Error', error.message);
    else { setSaved(true); setTimeout(() => setSaved(false), 2000); }
    setSaving(false);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  if (loading) return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.pageTitle}>Profile</Text>

          <View style={styles.avatarRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitials}>{(fullName || user?.email || '?')[0].toUpperCase()}</Text>
            </View>
            <View>
              <Text style={styles.avatarName}>{fullName || 'Distributor'}</Text>
              <Text style={styles.avatarEmail}>{user?.email || user?.phone}</Text>
            </View>
          </View>

          {profile?.distributor_code && (
            <View style={styles.codeCard}>
              <Text style={styles.codeLabel}>Distributor Code</Text>
              <Text style={styles.codeValue}>{profile.distributor_code}</Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Edit Details</Text>
            {[
              { label: 'Full Name', value: fullName, setter: setFullName, placeholder: 'Your name', max: 100 },
              { label: 'Phone Number', value: phone, setter: setPhone, placeholder: '+91 98765 43210', max: 20, keyboardType: 'phone-pad' as const },
              { label: 'Region / Territory', value: region, setter: setRegion, placeholder: 'e.g. Mumbai North', max: 100 },
            ].map(f => (
              <View key={f.label} style={styles.formGroup}>
                <Text style={styles.label}>{f.label}</Text>
                <TextInput
                  style={styles.input} value={f.value} onChangeText={f.setter}
                  placeholder={f.placeholder} maxLength={f.max}
                  keyboardType={f.keyboardType}
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            ))}
            <TouchableOpacity style={[styles.btnPrimary, saved && styles.btnSaved]} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color={colors.white} /> : (
                <><Ionicons name={saved ? 'checkmark' : 'save-outline'} size={18} color={colors.white} /><Text style={styles.btnPrimaryText}>{saved ? 'Saved!' : 'Save Changes'}</Text></>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Account</Text>
            <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={20} color={colors.error} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  pageTitle: { fontSize: fontSize.xl, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  avatarCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  avatarInitials: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.white },
  avatarName: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  avatarEmail: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  codeCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  codeLabel: { fontSize: fontSize.sm, color: colors.primary, fontWeight: '600' },
  codeValue: { fontSize: fontSize.md, fontWeight: '800', color: colors.primary },
  card: { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadow.sm },
  cardTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  formGroup: { marginBottom: spacing.md },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: fontSize.md, color: colors.text },
  btnPrimary: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.sm, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  btnSaved: { backgroundColor: colors.success },
  btnPrimaryText: { color: colors.white, fontSize: fontSize.md, fontWeight: '700' },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm },
  signOutText: { fontSize: fontSize.md, fontWeight: '600', color: colors.error },
});
