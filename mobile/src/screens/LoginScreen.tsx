import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Image, ScrollView, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { validateEmail, validatePhone, validateOTP, sanitizeInput } from '../lib/security';
import { colors, spacing, radius, fontSize, shadow } from '../lib/theme';

type Mode = 'email-login' | 'email-register' | 'phone';
type PhoneStep = 'send' | 'verify';

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={fieldStyles.group}>
      <Text style={fieldStyles.label}>{label}</Text>
      <TextInput style={fieldStyles.input} placeholderTextColor={colors.textMuted} {...props} />
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  group: { marginBottom: spacing.md },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: spacing.md, paddingVertical: 12,
    fontSize: fontSize.md, color: colors.text, backgroundColor: colors.white,
  },
});

export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('email-login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [region, setRegion] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState<PhoneStep>('send');
  const [phoneName, setPhoneName] = useState('');
  const [phoneRegion, setPhoneRegion] = useState('');
  const [loading, setLoading] = useState(false);

  const showError = (msg: string) => Alert.alert('Error', msg);

  const handleEmailSubmit = async () => {
    if (!validateEmail(email)) return showError('Invalid email address');
    setLoading(true);
    if (mode === 'email-login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) showError(error.message);
    } else {
      if (password.length < 6) { setLoading(false); return showError('Password must be at least 6 characters'); }
      const sanitizedName = sanitizeInput(fullName, 100);
      if (sanitizedName.length < 2) { setLoading(false); return showError('Full name must be at least 2 characters'); }
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: sanitizedName } } });
      if (error) showError(error.message);
      else if (data.user) {
        await supabase.from('profiles').upsert({ id: data.user.id, full_name: sanitizedName, region: sanitizeInput(region, 100) });
      }
    }
    setLoading(false);
  };

  const handlePhoneSend = async () => {
    if (!validatePhone(phoneInput)) return showError('Invalid phone number. Include country code (e.g., +91)');
    const sanitizedName = sanitizeInput(phoneName, 100);
    if (sanitizedName.length < 2) return showError('Full name must be at least 2 characters');
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: phoneInput });
    if (error) showError(error.message);
    else setPhoneStep('verify');
    setLoading(false);
  };

  const handlePhoneVerify = async () => {
    if (!validateOTP(otp)) return showError('Invalid OTP. Must be 6 digits');
    setLoading(true);
    const { data, error } = await supabase.auth.verifyOtp({ phone: phoneInput, token: otp, type: 'sms' });
    if (error) showError(error.message);
    else if (data.user) {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
      if (!profile) {
        await supabase.from('profiles').insert({
          id: data.user.id, full_name: sanitizeInput(phoneName, 100),
          phone: phoneInput, region: sanitizeInput(phoneRegion, 100),
        });
      }
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.logoBox}>
            <Image source={require('../../assets/SUTTIND_logo.png')} style={styles.logo} resizeMode="contain" />
            <Text style={styles.appName}>Suttind Star Rewards</Text>
            <Text style={styles.tagline}>Your sales & rewards platform</Text>
          </View>

          <View style={styles.card}>
            {mode !== 'phone' ? (
              <>
                <View style={styles.tabs}>
                  <TouchableOpacity style={[styles.tab, mode === 'email-login' && styles.tabActive]} onPress={() => setMode('email-login')}>
                    <Text style={[styles.tabText, mode === 'email-login' && styles.tabTextActive]}>Sign In</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.tab, mode === 'email-register' && styles.tabActive]} onPress={() => setMode('email-register')}>
                    <Text style={[styles.tabText, mode === 'email-register' && styles.tabTextActive]}>Register</Text>
                  </TouchableOpacity>
                </View>
                {mode === 'email-register' && (
                  <>
                    <Field label="Full Name" value={fullName} onChangeText={setFullName} placeholder="Enter your full name" />
                    <Field label="Region / Territory" value={region} onChangeText={setRegion} placeholder="e.g. Mumbai North" />
                  </>
                )}
                <Field label="Email Address" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" />
                <Field label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry />
                <TouchableOpacity style={styles.btnPrimary} onPress={handleEmailSubmit} disabled={loading}>
                  {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnPrimaryText}>{mode === 'email-login' ? 'Sign In' : 'Create Account'}</Text>}
                </TouchableOpacity>
                <View style={styles.divider}>
                  <View style={styles.dividerLine} /><Text style={styles.dividerText}>or</Text><View style={styles.dividerLine} />
                </View>
                <TouchableOpacity style={styles.btnSecondary} onPress={() => { setMode('phone'); setPhoneStep('send'); }}>
                  <Text style={styles.btnSecondaryText}>Sign in with Phone Number</Text>
                </TouchableOpacity>
              </>
            ) : phoneStep === 'send' ? (
              <>
                <TouchableOpacity style={styles.backBtn} onPress={() => setMode('email-login')}>
                  <Text style={styles.backBtnText}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.sectionTitle}>Phone Number Login</Text>
                <Field label="Phone Number" value={phoneInput} onChangeText={setPhoneInput} placeholder="+91 98765 43210" keyboardType="phone-pad" />
                <Text style={styles.hint}>Include country code (e.g. +91 for India)</Text>
                <Field label="Full Name" value={phoneName} onChangeText={setPhoneName} placeholder="Enter your full name" />
                <Field label="Region / Territory" value={phoneRegion} onChangeText={setPhoneRegion} placeholder="e.g. Mumbai North" />
                <TouchableOpacity style={styles.btnPrimary} onPress={handlePhoneSend} disabled={loading}>
                  {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnPrimaryText}>Send OTP</Text>}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity style={styles.backBtn} onPress={() => setPhoneStep('send')}>
                  <Text style={styles.backBtnText}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.sectionTitle}>Verify OTP</Text>
                <Text style={styles.otpDesc}>We sent a 6-digit code to</Text>
                <Text style={styles.otpPhone}>{phoneInput}</Text>
                <Field label="Enter OTP" value={otp} onChangeText={v => setOtp(v.replace(/\D/g, '').slice(0, 6))} placeholder="000000" keyboardType="number-pad" maxLength={6} />
                <TouchableOpacity style={styles.btnPrimary} onPress={handlePhoneVerify} disabled={loading || otp.length < 6}>
                  {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnPrimaryText}>Verify & Sign In</Text>}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPhoneStep('send')} style={styles.linkBtn}>
                  <Text style={styles.linkBtnText}>Didn't receive code? Send again</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
  logoBox: { alignItems: 'center', marginBottom: spacing.xl },
  logo: { width: 140, height: 80, marginBottom: spacing.md },
  appName: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.primary, textAlign: 'center' },
  tagline: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: spacing.xs },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing.lg, ...shadow.md },
  tabs: { flexDirection: 'row', backgroundColor: colors.borderLight, borderRadius: radius.sm, padding: 4, marginBottom: spacing.lg },
  tab: { flex: 1, paddingVertical: 9, borderRadius: radius.sm - 2, alignItems: 'center' },
  tabActive: { backgroundColor: colors.white, ...shadow.sm },
  tabText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.text },
  btnPrimary: { backgroundColor: colors.primary, borderRadius: radius.sm, paddingVertical: 14, alignItems: 'center', marginTop: spacing.sm },
  btnPrimaryText: { color: colors.white, fontSize: fontSize.md, fontWeight: '700' },
  btnSecondary: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 14, alignItems: 'center' },
  btnSecondaryText: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: fontSize.sm, marginHorizontal: spacing.sm },
  backBtn: { marginBottom: spacing.md },
  backBtnText: { color: colors.primary, fontSize: fontSize.sm, fontWeight: '600' },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, marginBottom: spacing.lg },
  hint: { fontSize: fontSize.xs, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.md },
  otpDesc: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center' },
  otpPhone: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: spacing.lg },
  linkBtn: { alignItems: 'center', marginTop: spacing.md },
  linkBtnText: { color: colors.primary, fontSize: fontSize.sm, fontWeight: '600' },
});
