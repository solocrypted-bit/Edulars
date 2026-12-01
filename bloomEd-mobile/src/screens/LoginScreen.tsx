import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton, Field, Heading, Icon, Notice, Panel } from '../components';
import { useTheme } from '../ThemeContext';
import type { LoginCredentials, LoginMode } from '../types';

export function LoginScreen({
  onSubmit,
  submitting,
  errorMessage,
}: {
  onSubmit: (credentials: LoginCredentials) => void;
  submitting: boolean;
  errorMessage: string;
}) {
  const { palette } = useTheme();
  const color = palette.brand;
  const [loginMode, setLoginMode] = useState<LoginMode>('admin');
  const [email, setEmail] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');

  const canSubmit =
    Boolean(schoolId.trim() && password.trim()) &&
    (loginMode !== 'admin' || Boolean(email.trim() && adminId.trim()));

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={[styles.brandIcon, { backgroundColor: color }]}>
              <Icon name="school" size={30} color={palette.onBrand} />
            </View>
            <Text style={[styles.brandWord, { color: palette.text }]}>bloomEd</Text>
            <Text style={[styles.brandTagline, { color: palette.muted }]}>Your school, connected.</Text>
          </View>

          <Panel style={styles.panel}>
            <Heading
              title="Welcome back"
              subtitle="Sign in to your school account."
              icon="log-in-outline"
              color={color}
            />

            <View style={[styles.modeSwitch, { backgroundColor: palette.surfaceMuted }]}>
              {(['admin', 'community'] as const).map((mode) => {
                const selected = loginMode === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setLoginMode(mode)}
                    style={[
                      styles.modeButton,
                      selected && {
                        backgroundColor: palette.surface,
                        shadowColor: palette.shadow,
                        elevation: 1,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.modeText, { color: selected ? color : palette.muted }]}
                    >
                      {mode === 'admin' ? 'Admin' : 'Teacher / Student / Parent'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.form}>
              {loginMode === 'admin' ? (
                <Field
                  label="Administrator email"
                  color={color}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="admin@school.com"
                />
              ) : null}
              <Field
                label="School ID"
                color={color}
                autoCapitalize="characters"
                value={schoolId}
                onChangeText={setSchoolId}
                placeholder="Your school's ID"
              />
              {loginMode === 'admin' ? (
                <Field
                  label="Administrator ID"
                  color={color}
                  autoCapitalize="characters"
                  value={adminId}
                  onChangeText={setAdminId}
                  placeholder="Your administrator ID"
                />
              ) : null}
              <Field
                label={loginMode === 'admin' ? 'Password' : 'Personal ID (password)'}
                color={color}
                secureTextEntry
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
                placeholder={
                  loginMode === 'admin' ? 'Enter password' : 'ID from your school administrator'
                }
              />
              {errorMessage ? <Notice text={errorMessage} error /> : null}
              <ActionButton
                title="Sign in securely"
                color={color}
                icon="lock-closed-outline"
                onPress={() => onSubmit({ loginMode, email, schoolId, adminId, password })}
                disabled={!canSubmit}
                busy={submitting}
              />
            </View>

            <View style={styles.footnoteRow}>
              <Icon name="shield-checkmark-outline" size={14} color={palette.muted} />
              <Text style={[styles.footnote, { color: palette.muted }]}>
                Use the same school credentials as the bloomEd web application.
              </Text>
            </View>
          </Panel>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 28 },
  brand: { alignItems: 'center', marginBottom: 22 },
  brandIcon: {
    alignItems: 'center',
    borderRadius: 20,
    height: 60,
    justifyContent: 'center',
    marginBottom: 12,
    width: 60,
  },
  brandWord: { fontSize: 21, fontWeight: '900', letterSpacing: 3 },
  brandTagline: { fontSize: 13, marginTop: 4 },
  panel: { gap: 18, padding: 20 },
  modeSwitch: {
    borderRadius: 13,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
  },
  modeButton: {
    alignItems: 'center',
    borderRadius: 10,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 8,
  },
  modeText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  form: { gap: 14 },
  footnoteRow: { alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center' },
  footnote: { flexShrink: 1, fontSize: 11, lineHeight: 16, textAlign: 'center' },
});
