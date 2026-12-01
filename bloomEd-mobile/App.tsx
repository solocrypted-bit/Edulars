import { StatusBar } from 'expo-status-bar';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Notice } from './src/components';
import { ThemeProvider, useResponsive, useTheme } from './src/ThemeContext';
import { ActionModal, AppHeader, BottomNav } from './src/shell';
import { HomeScreen } from './src/screens/HomeScreen';
import { LearningScreen } from './src/screens/LearningScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MoreScreen } from './src/screens/MoreScreen';
import { SchoolScreen } from './src/screens/SchoolScreen';
import { UpdatesScreen } from './src/screens/UpdatesScreen';
import {
  apiRequest,
  ApiError,
  loadMobileData,
  type AccountRole,
  type MobileData,
  type MobileUser,
} from './src/api';
import { displayValue, validSchoolColor } from './src/theme';
import {
  ROLE_LABEL,
  recordText,
  todayString,
  type LearningView,
  type LoginCredentials,
  type ModalMode,
  type SchoolView,
  type Tab,
} from './src/types';

const TOKEN_KEY = 'bloomEd.mobile.accessToken';

const EMPTY_DATA: MobileData = {
  overview: {},
  students: [],
  teachers: [],
  classes: [],
  assignments: [],
  assignmentSubmissions: [],
  grades: [],
  lessonPlans: [],
  attendance: [],
  announcements: [],
  library: [],
  borrowedBooks: [],
  timetable: [],
  messages: [],
  fees: [],
  payments: [],
  invoices: [],
  settings: {},
};

function optimizeLogo(uri: string, width: number, height: number): Promise<string> {
  return (async () => {
    const maxPixels = 768;
    const scale = Math.min(1, maxPixels / Math.max(width, height));
    const outputWidth = Math.max(1, Math.round(width * scale));
    const outputHeight = Math.max(1, Math.round(height * scale));
    const image = await ImageManipulator.ImageManipulator.manipulate(uri, {
      maxWidth: maxPixels,
      maxHeight: maxPixels,
    })
      .resize({ width: outputWidth, height: outputHeight })
      .renderAsync();
    const result = await image.saveAsync({
      format: ImageManipulator.SaveFormat.WEBP,
      compress: 0.78,
      base64: true,
    });
    if (!result.base64) throw new Error('The optimized image could not be encoded.');
    const dataUrl = `data:image/webp;base64,${result.base64}`;
    if (result.base64.length * 0.75 > 1024 * 1024) {
      throw new Error('The optimized logo is larger than 1 MB. Choose a smaller image.');
    }
    return dataUrl;
  })();
}

function MobileApp() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ tab?: string }>();
  const { palette, setPreference } = useTheme();
  const { isTablet } = useResponsive();
  const [token, setToken] = useState('');
  const [user, setUser] = useState<MobileUser | null>(null);
  const [data, setData] = useState<MobileData>(EMPTY_DATA);
  const [tab, setTab] = useState<Tab>('home');
  const [schoolView, setSchoolView] = useState<SchoolView>('students');
  const [learningView, setLearningView] = useState<LearningView>('assignments');
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [activeAssignment, setActiveAssignment] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [logoDraft, setLogoDraft] = useState<string | null>(null);

  const schoolName = displayValue(data.settings.schoolName, displayValue(data.overview.schoolName, 'bloomEd'));
  const schoolColor = validSchoolColor(data.settings.primaryColor);
  const routeTabs: Tab[] = ['home', 'school', 'learning', 'updates', 'more'];

  useEffect(() => {
    if (routeParams.tab && routeTabs.includes(routeParams.tab as Tab) && routeParams.tab !== tab) {
      setTab(routeParams.tab as Tab);
    }
  }, [routeParams.tab, tab]);

  function navigateToTab(nextTab: Tab) {
    setTab(nextTab);
    router.setParams({ tab: nextTab });
  }

  async function signOut() {
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not clear the saved sign-in.');
    }
    setToken('');
    setUser(null);
    setData(EMPTY_DATA);
    setTab('home');
    router.setParams({ tab: 'home' });
  }

  async function fetchData(accessToken: string, accountRole: AccountRole) {
    const freshData = await loadMobileData(accessToken, accountRole);
    setData(freshData);
    setLogoDraft(
      typeof freshData.settings.schoolLogoData === 'string'
        ? freshData.settings.schoolLogoData
        : null,
    );
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const savedToken = await SecureStore.getItemAsync(TOKEN_KEY);
        if (!savedToken) return;
        const result = await apiRequest<{ user: MobileUser }>('/auth/me', savedToken);
        if (!active) return;
        setToken(savedToken);
        setUser(result.user);
        setErrorMessage('');
        try {
          await fetchData(savedToken, result.user.role);
        } catch (error) {
          if (active) {
            setErrorMessage(error instanceof Error ? error.message : 'Could not load school data.');
          }
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          try {
            await SecureStore.deleteItemAsync(TOKEN_KEY);
          } catch {
            if (active) {
              setErrorMessage('Could not clear the expired saved sign-in. Please sign in again.');
            }
          }
        } else if (active) {
          setErrorMessage(error instanceof Error ? error.message : 'Could not restore the saved sign-in.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(credentials: LoginCredentials) {
    setSubmitting(true);
    setErrorMessage('');
    setNotice('');
    const payload =
      credentials.loginMode === 'admin'
        ? {
            accountType: 'admin',
            email: credentials.email.trim().toLowerCase(),
            schoolId: credentials.schoolId.trim(),
            adminId: credentials.adminId.trim(),
            password: credentials.password,
          }
        : {
            accountType: 'community',
            schoolId: credentials.schoolId.trim().toUpperCase(),
            password: credentials.password.trim().toUpperCase(),
          };
    try {
      const result = await apiRequest<{ token: string; user: MobileUser }>('/auth/login', undefined, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await SecureStore.setItemAsync(TOKEN_KEY, result.token);
      setToken(result.token);
      setUser(result.user);
      try {
        await fetchData(result.token, result.user.role);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Signed in, but school data could not be loaded.');
      }
      setTab('home');
      router.setParams({ tab: 'home' });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function refreshData() {
    if (!token || !user) return;
    setRefreshing(true);
    setErrorMessage('');
    try {
      await fetchData(token, user.role);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not refresh school data.';
      setErrorMessage(message);
      if (error instanceof ApiError && error.status === 401) {
        await signOut();
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function sendRequest(path: string, method: 'POST' | 'PUT', body: Record<string, unknown>) {
    if (!token || !user) return;
    setSubmitting(true);
    setErrorMessage('');
    setNotice('');
    try {
      await apiRequest(path, token, { method, body: JSON.stringify(body) });
      await fetchData(token, user.role);
      setModalMode(null);
      setActiveAssignment(null);
      setForm({});
      setNotice('Saved successfully.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The change could not be saved.');
      if (error instanceof ApiError && error.status === 401) {
        await signOut();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function saveSchoolSettings() {
    if (!token || !user || user.role !== 'admin') return;
    await sendRequest('/settings', 'PUT', {
      schoolName: displayValue(data.settings.schoolName, schoolName),
      academicYear: displayValue(
        data.settings.academicYear,
        `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
      ),
      primaryColor: schoolColor,
      schoolLogoData: logoDraft || '',
    });
  }

  async function chooseSchoolLogo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMessage('Allow photo-library access to choose a school logo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
    });
    if (result.canceled || !result.assets[0]) return;
    try {
      const asset = result.assets[0];
      setLogoDraft(await optimizeLogo(asset.uri, asset.width, asset.height));
      setNotice('Logo optimized. Save school branding to publish it.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The image could not be optimized.');
    }
  }

  async function markAttendance(student: Record<string, unknown>, present: boolean) {
    if (!token) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      await apiRequest('/academics/attendance', token, {
        method: 'POST',
        body: JSON.stringify({
          studentId: recordText(student, 'id'),
          date: todayString(),
          present,
          term: displayValue(data.settings.term, 'Current Term'),
          weekday: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
        }),
      });
      await refreshData();
      setNotice(`${recordText(student, 'name')}'s attendance was saved.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Attendance could not be saved.');
    } finally {
      setSubmitting(false);
    }
  }

  function openForm(mode: Exclude<ModalMode, null>, assignment?: Record<string, unknown>) {
    setActiveAssignment(assignment || null);
    setForm({});
    setErrorMessage('');
    setModalMode(mode);
  }

  function updateForm(key: string, value: string) {
    setErrorMessage('');
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submitForm() {
    if (modalMode === 'announcement') {
      void sendRequest('/school-life/announcements', 'POST', {
        title: form.title || '',
        content: form.content || '',
        priority: form.priority || 'Normal',
      });
    } else if (modalMode === 'assignment') {
      void sendRequest('/assignments', 'POST', {
        title: form.title || '',
        subject: form.subject || '',
        className: form.className || '',
        dueDate: form.dueDate || '',
        description: form.description || '',
      });
    } else if (modalMode === 'lesson') {
      void sendRequest('/academics/lesson-plans', 'POST', {
        subject: form.subject || '',
        topic: form.topic || '',
        className: form.className || '',
        content: form.content || '',
      });
    } else if (modalMode === 'submission' && activeAssignment) {
      void sendRequest('/assignment-submissions', 'POST', {
        assignmentId: recordText(activeAssignment, 'id'),
        response: form.response || '',
      });
    }
  }

  if (loading) {
    return (
      <View style={[styles.startup, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.brand} />
        <Text style={[styles.startupText, { color: palette.muted }]}>Opening bloomEd…</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style={palette.isDark ? 'light' : 'dark'} />
        <LoginScreen onSubmit={handleLogin} submitting={submitting} errorMessage={errorMessage} />
      </>
    );
  }

  const greeting = `Hello, ${user.name.split(' ')[0]}`;

  return (
    <SafeAreaView style={[styles.safeRoot, { backgroundColor: palette.background }]}>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <AppHeader
        schoolName={schoolName}
        roleLabel={ROLE_LABEL[user.role]}
        logo={typeof data.settings.schoolLogoData === 'string' && data.settings.schoolLogoData ? data.settings.schoolLogoData : null}
        color={schoolColor}
        refreshing={refreshing}
        isDark={palette.isDark}
        onRefresh={() => void refreshData()}
        onToggleTheme={() => setPreference(palette.isDark ? 'light' : 'dark')}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.contentContainer, isTablet && styles.contentContainerWide]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshData()}
            tintColor={schoolColor}
            colors={[schoolColor]}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        {errorMessage ? (
          <Notice
            text={errorMessage}
            error
            onDismiss={() => setErrorMessage('')}
            action={token ? () => void refreshData() : undefined}
          />
        ) : null}
        {notice ? <Notice text={notice} onDismiss={() => setNotice('')} /> : null}
        {tab === 'home' ? (
          <HomeScreen greeting={greeting} user={user} data={data} color={schoolColor} onOpen={navigateToTab} />
        ) : null}
        {tab === 'school' ? (
          <SchoolScreen user={user} data={data} color={schoolColor} selected={schoolView} onSelect={setSchoolView} />
        ) : null}
        {tab === 'learning' ? (
          <LearningScreen
            user={user}
            data={data}
            color={schoolColor}
            selected={learningView}
            onSelect={setLearningView}
            onOpenForm={openForm}
            onMarkAttendance={markAttendance}
            submitting={submitting}
          />
        ) : null}
        {tab === 'updates' ? (
          <UpdatesScreen user={user} data={data} color={schoolColor} onPost={() => openForm('announcement')} />
        ) : null}
        {tab === 'more' ? (
          <MoreScreen
            user={user}
            data={data}
            color={schoolColor}
            logoDraft={logoDraft}
            onChooseLogo={() => void chooseSchoolLogo()}
            onClearLogo={() => setLogoDraft('')}
            onColor={(color) =>
              setData((current) => ({
                ...current,
                settings: { ...current.settings, primaryColor: color },
              }))
            }
            onSave={() => void saveSchoolSettings()}
            onLogout={() => void signOut()}
            saving={submitting}
          />
        ) : null}
      </ScrollView>

      <BottomNav
        active={tab}
        color={schoolColor}
        bottomInset={insets.bottom}
        onSelect={(nextTab) => {
          navigateToTab(nextTab);
          setErrorMessage('');
          setNotice('');
        }}
      />

      <ActionModal
        visible={modalMode !== null}
        mode={modalMode}
        form={form}
        color={schoolColor}
        assignmentTitle={activeAssignment ? recordText(activeAssignment, 'title') : ''}
        assignmentDue={activeAssignment ? recordText(activeAssignment, 'dueDate') : ''}
        submitting={submitting}
        errorMessage={errorMessage}
        onChange={updateForm}
        onClose={() => {
          setModalMode(null);
          setActiveAssignment(null);
          setForm({});
        }}
        onSubmit={submitForm}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MobileApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  startup: { alignItems: 'center', flex: 1, gap: 12, justifyContent: 'center' },
  startupText: { fontSize: 14, fontWeight: '600' },
  safeRoot: { flex: 1 },
  content: { flex: 1 },
  contentContainer: { gap: 16, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 22 },
  contentContainerWide: { alignSelf: 'center', maxWidth: 900, width: '100%' },
});
