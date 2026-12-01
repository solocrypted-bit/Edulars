import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, Field, Icon, Notice, type IoniconName } from './components';
import { useTheme } from './ThemeContext';
import { tintColor } from './theme';
import type { ModalMode, Tab } from './types';

const NAV_ITEMS: { id: Tab; label: string; icon: IoniconName; activeIcon: IoniconName }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { id: 'school', label: 'School', icon: 'school-outline', activeIcon: 'school' },
  { id: 'learning', label: 'Learning', icon: 'book-outline', activeIcon: 'book' },
  { id: 'updates', label: 'Updates', icon: 'megaphone-outline', activeIcon: 'megaphone' },
  { id: 'more', label: 'More', icon: 'grid-outline', activeIcon: 'grid' },
];

export function AppHeader({
  schoolName,
  roleLabel,
  logo,
  color,
  refreshing,
  isDark,
  onRefresh,
  onToggleTheme,
}: {
  schoolName: string;
  roleLabel: string;
  logo: string | null;
  color: string;
  refreshing: boolean;
  isDark: boolean;
  onRefresh: () => void;
  onToggleTheme: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.header,
        { backgroundColor: palette.surface, borderBottomColor: palette.border },
      ]}
    >
      {logo ? (
        <Image source={{ uri: logo }} style={styles.logo} accessibilityLabel={`${schoolName} logo`} />
      ) : (
        <View style={[styles.logoFallback, { backgroundColor: color }]}>
          <Text style={styles.logoLetter}>{schoolName.charAt(0).toUpperCase()}</Text>
        </View>
      )}
      <View style={styles.headerTitles}>
        <Text numberOfLines={1} style={[styles.headerSchool, { color: palette.text }]}>
          {schoolName}
        </Text>
        <Text numberOfLines={1} style={[styles.headerRole, { color: palette.muted }]}>
          {roleLabel} portal
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        onPress={onToggleTheme}
        style={[styles.iconButton, { backgroundColor: palette.surfaceMuted }]}
      >
        <Icon name={isDark ? 'sunny-outline' : 'moon-outline'} size={19} color={palette.textSecondary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Refresh school data"
        onPress={onRefresh}
        disabled={refreshing}
        style={[styles.iconButton, { backgroundColor: tintColor(color, 0.12) }]}
      >
        <Icon
          name={refreshing ? 'sync-outline' : 'refresh-outline'}
          size={19}
          color={color}
        />
      </Pressable>
    </View>
  );
}

export function BottomNav({
  active,
  color,
  bottomInset,
  onSelect,
}: {
  active: Tab;
  color: string;
  bottomInset: number;
  onSelect: (tab: Tab) => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.nav,
        {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          paddingBottom: Math.max(bottomInset, 8),
        },
      ]}
    >
      {NAV_ITEMS.map((item) => {
        const selected = active === item.id;
        const foreground = selected ? color : palette.muted;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelect(item.id)}
            style={styles.navItem}
          >
            <View
              style={[
                styles.navMark,
                selected && { backgroundColor: tintColor(color, 0.12) },
              ]}
            >
              <Icon name={selected ? item.activeIcon : item.icon} size={20} color={foreground} />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.navLabel,
                { color: foreground },
                selected && styles.navLabelActive,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ActionModal({
  visible,
  mode,
  form,
  color,
  assignmentTitle,
  assignmentDue,
  submitting,
  errorMessage,
  onChange,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  mode: ModalMode;
  form: Record<string, string>;
  color: string;
  assignmentTitle: string;
  assignmentDue: string;
  submitting: boolean;
  errorMessage: string;
  onChange: (key: string, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const { palette } = useTheme();
  const title =
    mode === 'announcement'
      ? 'Post a school update'
      : mode === 'assignment'
        ? 'Create assignment'
        : mode === 'lesson'
          ? 'Create lesson note'
          : 'Submit assignment';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.modalSheet,
            { backgroundColor: palette.elevated, borderColor: palette.border },
          ]}
        >
          <View style={[styles.modalHandle, { backgroundColor: palette.border }]} />
          <View style={styles.modalHeading}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close form">
              <Icon name="close" size={22} color={palette.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.modalFields}>
            {errorMessage ? <Notice text={errorMessage} error /> : null}
            {mode === 'announcement' ? (
              <>
                <Field label="Title" color={color} value={form.title || ''} onChangeText={(value) => onChange('title', value)} placeholder="School update title" />
                <Field label="Message" color={color} multiline value={form.content || ''} onChangeText={(value) => onChange('content', value)} placeholder="Write the announcement" />
              </>
            ) : null}
            {mode === 'assignment' ? (
              <>
                <Field label="Title" color={color} value={form.title || ''} onChangeText={(value) => onChange('title', value)} placeholder="Assignment title" />
                <Field label="Subject" color={color} value={form.subject || ''} onChangeText={(value) => onChange('subject', value)} placeholder="Subject" />
                <Field label="Class" color={color} value={form.className || ''} onChangeText={(value) => onChange('className', value)} placeholder="Class name" />
                <Field label="Due date (YYYY-MM-DD)" color={color} value={form.dueDate || ''} onChangeText={(value) => onChange('dueDate', value)} placeholder="2026-12-01" />
                <Field label="Instructions" color={color} multiline value={form.description || ''} onChangeText={(value) => onChange('description', value)} placeholder="Assignment instructions" />
              </>
            ) : null}
            {mode === 'lesson' ? (
              <>
                <Field label="Subject" color={color} value={form.subject || ''} onChangeText={(value) => onChange('subject', value)} placeholder="Subject" />
                <Field label="Topic" color={color} value={form.topic || ''} onChangeText={(value) => onChange('topic', value)} placeholder="Lesson topic" />
                <Field label="Class" color={color} value={form.className || ''} onChangeText={(value) => onChange('className', value)} placeholder="Class name" />
                <Field label="Lesson content" color={color} multiline value={form.content || ''} onChangeText={(value) => onChange('content', value)} placeholder="Lesson objectives and notes" />
              </>
            ) : null}
            {mode === 'submission' ? (
              <>
                <Text style={[styles.submissionPrompt, { color: palette.textSecondary }]}>
                  {assignmentTitle} · Due {assignmentDue || '—'}
                </Text>
                <Field label="Your response" color={color} multiline value={form.response || ''} onChangeText={(value) => onChange('response', value)} placeholder="Write your answer" />
              </>
            ) : null}
            <ActionButton title="Save" color={color} onPress={onSubmit} busy={submitting} icon="checkmark" />
            <Pressable onPress={onClose} style={styles.cancelButton} accessibilityRole="button">
              <Text style={[styles.cancelText, { color: palette.muted }]}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 66,
    paddingHorizontal: 16,
  },
  logo: { borderRadius: 23, height: 46, width: 46 },
  logoFallback: { alignItems: 'center', borderRadius: 23, height: 46, justifyContent: 'center', width: 46 },
  logoLetter: { color: '#ffffff', fontSize: 20, fontWeight: '900' },
  headerTitles: { flex: 1, gap: 2 },
  headerSchool: { fontSize: 15, fontWeight: '800' },
  headerRole: { fontSize: 11, fontWeight: '600' },
  iconButton: {
    alignItems: 'center',
    borderRadius: 12,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  nav: {
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    paddingTop: 7,
  },
  navItem: { alignItems: 'center', flex: 1, gap: 3 },
  navMark: {
    alignItems: 'center',
    borderRadius: 13,
    height: 32,
    justifyContent: 'center',
    width: 46,
  },
  navLabel: { fontSize: 10, fontWeight: '600' },
  navLabelActive: { fontWeight: '800' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: '90%',
    paddingBottom: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  modalHandle: { alignSelf: 'center', borderRadius: 99, height: 4, marginBottom: 16, width: 42 },
  modalHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  modalFields: { gap: 15, paddingBottom: 18 },
  submissionPrompt: { fontSize: 14, fontWeight: '700', lineHeight: 21 },
  cancelButton: { alignItems: 'center', paddingVertical: 8 },
  cancelText: { fontSize: 13, fontWeight: '700' },
});
