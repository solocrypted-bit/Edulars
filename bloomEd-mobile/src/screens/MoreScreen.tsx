import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ActionButton,
  ChoiceChip,
  Heading,
  Icon,
  Panel,
  Stack,
  type IoniconName,
} from '../components';
import { useTheme, type ThemePreference } from '../ThemeContext';
import { PRIMARY_COLORS, ROLE_LABEL } from '../types';
import type { MobileData, MobileUser } from '../api';

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: IoniconName }[] = [
  { id: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { id: 'light', label: 'Light', icon: 'sunny-outline' },
  { id: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export function MoreScreen({
  user,
  data,
  color,
  logoDraft,
  onChooseLogo,
  onClearLogo,
  onColor,
  onSave,
  onLogout,
  saving,
}: {
  user: MobileUser;
  data: MobileData;
  color: string;
  logoDraft: string | null;
  onChooseLogo: () => void;
  onClearLogo: () => void;
  onColor: (color: string) => void;
  onSave: () => void;
  onLogout: () => void;
  saving: boolean;
}) {
  const { palette, preference, setPreference } = useTheme();
  const schoolName =
    (typeof data.settings.schoolName === 'string' && data.settings.schoolName) || 'bloomEd';

  return (
    <Stack>
      <Heading
        title="Account & settings"
        subtitle="Your secure school account."
        icon="person-circle-outline"
        color={color}
      />

      <Panel style={styles.profilePanel}>
        <View style={[styles.profileAvatar, { backgroundColor: color }]}>
          <Text style={styles.profileAvatarText}>{user.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.profileText}>
          <Text style={[styles.profileName, { color: palette.text }]}>{user.name}</Text>
          <Text style={[styles.profileMeta, { color: palette.muted }]}>
            {ROLE_LABEL[user.role]} · {user.schoolId}
          </Text>
          {user.email ? (
            <Text style={[styles.profileMeta, { color: palette.muted }]}>{user.email}</Text>
          ) : null}
        </View>
      </Panel>

      <Panel style={styles.section}>
        <Heading title="Appearance" subtitle="Choose how bloomEd looks on this device." icon="color-palette-outline" color={color} />
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((option) => (
            <View key={option.id} style={styles.themeOption}>
              <ChoiceChip
                label={option.label}
                icon={option.icon}
                selected={preference === option.id}
                color={color}
                onPress={() => setPreference(option.id)}
              />
            </View>
          ))}
        </View>
      </Panel>

      {user.role === 'admin' ? (
        <Panel style={styles.section}>
          <Heading
            title="School branding"
            subtitle="Choose the color and logo shared across your school."
            icon="color-palette-outline"
            color={color}
          />
          <Text style={[styles.label, { color: palette.text }]}>Primary color</Text>
          <View style={styles.colorRow}>
            {PRIMARY_COLORS.map((item) => {
              const selected = item === color;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityLabel={`Set school color ${item}`}
                  accessibilityState={{ selected }}
                  onPress={() => onColor(item)}
                  style={[
                    styles.colorSwatch,
                    { backgroundColor: item, borderColor: palette.surface },
                    selected && { borderColor: palette.text, borderWidth: 3 },
                  ]}
                >
                  {selected ? <Icon name="checkmark" size={16} color="#ffffff" /> : null}
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.label, { color: palette.text }]}>School logo</Text>
          {logoDraft ? (
            <Image
              source={{ uri: logoDraft }}
              style={[styles.logoPreview, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}
              resizeMode="contain"
            />
          ) : (
            <Text style={[styles.hint, { color: palette.muted }]}>No school logo has been set.</Text>
          )}
          <ActionButton
            title="Choose and optimize logo"
            color={color}
            secondary
            icon="image-outline"
            onPress={onChooseLogo}
          />
          {logoDraft ? (
            <Pressable onPress={onClearLogo} style={styles.removeLogoButton} accessibilityRole="button">
              <Icon name="trash-outline" size={15} color={palette.danger} />
              <Text style={[styles.removeLogoText, { color: palette.danger }]}>Remove school logo</Text>
            </Pressable>
          ) : null}
          <ActionButton title="Save school branding" color={color} icon="save-outline" onPress={onSave} busy={saving} />
        </Panel>
      ) : (
        <Panel style={styles.section}>
          <Heading
            title={schoolName}
            subtitle="Your school workspace is connected to the secure bloomEd service."
            icon="shield-checkmark-outline"
            color={color}
          />
          <Text style={[styles.hint, { color: palette.muted }]}>
            Pull down on any main screen to refresh your school information.
          </Text>
        </Panel>
      )}

      <ActionButton title="Sign out" color={palette.danger} secondary icon="log-out-outline" onPress={onLogout} />
      <Text style={[styles.version, { color: palette.muted }]}>
        bloomEd Mobile · School ID {user.schoolId}
      </Text>
    </Stack>
  );
}

const styles = StyleSheet.create({
  profilePanel: { alignItems: 'center', flexDirection: 'row', gap: 13 },
  profileAvatar: { alignItems: 'center', borderRadius: 26, height: 52, justifyContent: 'center', width: 52 },
  profileAvatarText: { color: '#ffffff', fontSize: 21, fontWeight: '900' },
  profileText: { flex: 1, gap: 4 },
  profileName: { fontSize: 16, fontWeight: '800' },
  profileMeta: { fontSize: 12, lineHeight: 17 },
  section: { gap: 14 },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeOption: { flexGrow: 1 },
  label: { fontSize: 13, fontWeight: '800' },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingVertical: 2 },
  colorSwatch: {
    alignItems: 'center',
    borderRadius: 19,
    borderWidth: 3,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  logoPreview: { alignSelf: 'flex-start', borderRadius: 12, borderWidth: 1, height: 96, width: 128 },
  hint: { fontSize: 12, lineHeight: 17 },
  removeLogoButton: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 6, paddingVertical: 4 },
  removeLogoText: { fontSize: 12, fontWeight: '700' },
  version: { fontSize: 11, textAlign: 'center' },
});
