import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './ThemeContext';
import { tintColor } from './theme';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IoniconName;
  size?: number;
  color: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}

/** Vertical rhythm used inside every screen. */
export function Stack({ children, style }: { children: ReactNode; style?: object }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.stack, { backgroundColor: palette.background }, style]}>{children}</View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: object }) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          shadowColor: palette.shadow,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Heading({
  title,
  subtitle,
  icon,
  color,
}: {
  title: string;
  subtitle?: string;
  icon?: IoniconName;
  color?: string;
}) {
  const { palette } = useTheme();
  return (
    <View style={styles.heading}>
      <View style={styles.headingRow}>
        {icon ? <Icon name={icon} size={18} color={color || palette.brand} /> : null}
        <Text style={[styles.headingTitle, { color: palette.text }]}>{title}</Text>
      </View>
      {subtitle ? (
        <Text style={[styles.headingSubtitle, { color: palette.muted }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export function ActionButton({
  title,
  onPress,
  color,
  secondary = false,
  disabled = false,
  busy = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  color: string;
  secondary?: boolean;
  disabled?: boolean;
  busy?: boolean;
  icon?: IoniconName;
  style?: object;
}) {
  const { palette } = useTheme();
  const foreground = secondary ? color : palette.onBrand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary
          ? { backgroundColor: tintColor(color, palette.isDark ? 0.2 : 0.1), borderColor: tintColor(color, 0.35), borderWidth: 1 }
          : { backgroundColor: color },
        (disabled || busy) && styles.buttonDisabled,
        pressed && !disabled && !busy && styles.buttonPressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} size="small" />
      ) : (
        <View style={styles.buttonRow}>
          {icon ? <Icon name={icon} size={17} color={foreground} /> : null}
          <Text style={[styles.buttonText, { color: foreground }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  color,
  multiline = false,
  style,
  ...props
}: TextInputProps & { label: string; color: string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={palette.muted}
        selectionColor={color}
        style={[
          styles.input,
          {
            backgroundColor: palette.surfaceMuted,
            borderColor: palette.border,
            color: palette.text,
          },
          multiline && styles.multiline,
          style,
        ]}
      />
    </View>
  );
}

export function Tag({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.tag, { backgroundColor: tintColor(color, 0.12) }]}>
      <Text style={[styles.tagText, { color }]}>{label}</Text>
    </View>
  );
}

export function DataCard({
  title,
  subtitle,
  detail,
  badge,
  icon,
  color,
}: {
  title: string;
  subtitle?: string;
  detail?: string;
  badge?: string;
  icon?: IoniconName;
  color: string;
}) {
  const { palette } = useTheme();
  return (
    <Panel style={styles.dataCard}>
      <View style={styles.dataCardTop}>
        {icon ? (
          <View style={[styles.dataIcon, { backgroundColor: tintColor(color, 0.12) }]}>
            <Icon name={icon} size={17} color={color} />
          </View>
        ) : null}
        <View style={styles.dataCardText}>
          <Text style={[styles.dataTitle, { color: palette.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.dataSubtitle, { color: palette.muted }]}>{subtitle}</Text>
          ) : null}
        </View>
        {badge ? <Tag label={badge} color={color} /> : null}
      </View>
      {detail ? (
        <Text style={[styles.dataDetail, { color: palette.textSecondary }]}>{detail}</Text>
      ) : null}
    </Panel>
  );
}

export function StatCard({
  label,
  value,
  icon,
  color,
  basis,
}: {
  label: string;
  value: string;
  icon?: IoniconName;
  color: string;
  basis: string;
}) {
  const { palette } = useTheme();
  return (
    <Panel style={[styles.statCard, { flexBasis: basis }]}>
      {icon ? (
        <View style={[styles.statIcon, { backgroundColor: tintColor(color, 0.12) }]}>
          <Icon name={icon} size={15} color={color} />
        </View>
      ) : null}
      <Text numberOfLines={1} style={[styles.statValue, { color: palette.text }]}>
        {value}
      </Text>
      <Text numberOfLines={1} style={[styles.statLabel, { color: palette.muted }]}>
        {label}
      </Text>
    </Panel>
  );
}

export function EmptyState({
  message,
  icon = 'file-tray-outline',
}: {
  message: string;
  icon?: IoniconName;
}) {
  const { palette } = useTheme();
  return (
    <Panel style={[styles.empty, { backgroundColor: palette.surfaceMuted }]}>
      <Icon name={icon} size={26} color={palette.muted} />
      <Text style={[styles.emptyText, { color: palette.muted }]}>{message}</Text>
    </Panel>
  );
}

export function Notice({
  text,
  error = false,
  onDismiss,
  action,
}: {
  text: string;
  error?: boolean;
  onDismiss?: () => void;
  action?: () => void;
}) {
  const { palette } = useTheme();
  const tone = error
    ? { background: palette.dangerSurface, border: palette.dangerBorder, foreground: palette.danger, icon: 'alert-circle-outline' as IoniconName }
    : { background: palette.successSurface, border: palette.successBorder, foreground: palette.success, icon: 'checkmark-circle-outline' as IoniconName };
  return (
    <View
      style={[styles.notice, { backgroundColor: tone.background, borderColor: tone.border }]}
      accessibilityRole="alert"
    >
      <Icon name={tone.icon} size={17} color={tone.foreground} />
      <Text style={[styles.noticeText, { color: tone.foreground }]}>{text}</Text>
      {action ? (
        <Pressable onPress={action} accessibilityRole="button">
          <Text style={[styles.noticeAction, { color: tone.foreground }]}>Retry</Text>
        </Pressable>
      ) : onDismiss ? (
        <Pressable onPress={onDismiss} accessibilityLabel="Dismiss message" hitSlop={8}>
          <Icon name="close" size={16} color={tone.foreground} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function ChoiceChip({
  label,
  selected,
  color,
  icon,
  onPress,
}: {
  label: string;
  selected: boolean;
  color: string;
  icon?: IoniconName;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const foreground = selected ? palette.onBrand : palette.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.choiceChip,
        {
          backgroundColor: selected ? color : palette.surface,
          borderColor: selected ? color : palette.border,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={14} color={foreground} /> : null}
      <Text style={[styles.choiceChipText, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function ChoiceRow({
  items,
  selected,
  color,
  onSelect,
}: {
  items: { id: string; label: string; icon?: IoniconName }[];
  selected: string;
  color: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.choiceRow}>
      {items.map((item) => (
        <ChoiceChip
          key={item.id}
          label={item.label}
          icon={item.icon}
          selected={selected === item.id}
          color={color}
          onPress={() => onSelect(item.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  panel: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 1,
  },
  heading: { gap: 4 },
  headingRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  headingTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.2 },
  headingSubtitle: { fontSize: 13, lineHeight: 19 },
  button: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: 13,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.85 },
  buttonRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  buttonText: { fontSize: 14, fontWeight: '800' },
  field: { gap: 7 },
  fieldLabel: { fontSize: 13, fontWeight: '700' },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  tag: { alignSelf: 'flex-start', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 },
  tagText: { fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  dataCard: { gap: 10 },
  dataCardTop: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  dataCardText: { flex: 1, gap: 3 },
  dataIcon: {
    alignItems: 'center',
    borderRadius: 11,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  dataTitle: { fontSize: 15, fontWeight: '800' },
  dataSubtitle: { fontSize: 12, lineHeight: 17 },
  dataDetail: { fontSize: 13, lineHeight: 19 },
  statCard: { flexGrow: 1, gap: 6, minHeight: 96, padding: 14 },
  statIcon: {
    alignItems: 'center',
    borderRadius: 9,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  statValue: { fontSize: 19, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '700' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  emptyText: { fontSize: 13, textAlign: 'center' },
  notice: {
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 18 },
  noticeAction: { fontSize: 13, fontWeight: '900' },
  choiceChip: {
    alignItems: 'center',
    borderRadius: 99,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  choiceChipText: { fontSize: 12, fontWeight: '700' },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
