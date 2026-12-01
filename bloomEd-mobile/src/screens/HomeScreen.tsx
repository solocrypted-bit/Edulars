import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DataCard, EmptyState, Icon, Panel, Stack, StatCard, type IoniconName } from '../components';
import { useResponsive, useTheme } from '../ThemeContext';
import { formatNaira, tintColor } from '../theme';
import { ROLE_LABEL, recordText } from '../types';
import type { MobileData, MobileUser } from '../api';
import type { Tab } from '../types';

function schoolNameLabel(data: MobileData, user: MobileUser): string {
  const name =
    (typeof data.settings.schoolName === 'string' && data.settings.schoolName.trim()) ||
    (typeof data.overview.schoolName === 'string' && data.overview.schoolName.trim()) ||
    'bloomEd';
  return `${name.toUpperCase()} · ${ROLE_LABEL[user.role].toUpperCase()}`;
}

export function HomeScreen({
  greeting,
  user,
  data,
  color,
  onOpen,
}: {
  greeting: string;
  user: MobileUser;
  data: MobileData;
  color: string;
  onOpen: (tab: Tab) => void;
}) {
  const { palette } = useTheme();
  const { statColumns } = useResponsive();
  const basis = `${Math.floor(100 / statColumns) - 2}%`;

  const stats: { label: string; value: string; icon: IoniconName }[] =
    user.role === 'admin'
      ? [
          { label: 'Students', value: recordText(data.overview, 'totalStudents') || String(data.students.length), icon: 'people-outline' },
          { label: 'Teachers', value: recordText(data.overview, 'totalTeachers') || String(data.teachers.length), icon: 'person-outline' },
          { label: 'Classes', value: recordText(data.overview, 'totalClasses') || String(data.classes.length), icon: 'business-outline' },
          { label: 'Fees outstanding', value: formatNaira(data.overview.feeBalance), icon: 'cash-outline' },
        ]
      : user.role === 'teacher'
        ? [
            { label: 'My classes', value: String(data.classes.length), icon: 'business-outline' },
            { label: 'Students', value: String(data.students.length), icon: 'people-outline' },
            { label: 'Assignments', value: String(data.assignments.length), icon: 'document-text-outline' },
            { label: 'Lesson notes', value: String(data.lessonPlans.length), icon: 'reader-outline' },
          ]
        : user.role === 'student'
          ? [
              { label: 'Assignments', value: String(data.assignments.length), icon: 'document-text-outline' },
              { label: 'Grades', value: String(data.grades.length), icon: 'stats-chart-outline' },
              { label: 'Lesson notes', value: String(data.lessonPlans.length), icon: 'reader-outline' },
              { label: 'Fees', value: String(data.fees.length), icon: 'cash-outline' },
            ]
          : [
              { label: 'Children', value: String(data.students.length), icon: 'people-outline' },
              { label: 'Assignments', value: String(data.assignments.length), icon: 'document-text-outline' },
              { label: 'Grades', value: String(data.grades.length), icon: 'stats-chart-outline' },
              { label: 'Fees', value: String(data.fees.length), icon: 'cash-outline' },
            ];

  const announcements = data.announcements.slice(0, 3);

  return (
    <Stack>
      <View style={[styles.banner, { backgroundColor: color }]}>
        <View style={styles.bannerText}>
          <Text style={styles.bannerEyebrow}>{schoolNameLabel(data, user)}</Text>
          <Text style={styles.bannerTitle}>{greeting}!</Text>
          <Text style={styles.bannerCaption}>
            Your school workspace, records and updates in one place.
          </Text>
        </View>
        <View style={styles.bannerGlyph}>
          <Icon name="school" size={54} color="rgba(255,255,255,0.18)" />
        </View>
      </View>

      <View style={styles.statsGrid}>
        {stats.map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={stat.icon}
            color={color}
            basis={basis}
          />
        ))}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Latest updates</Text>
        <Pressable
          onPress={() => onOpen('updates')}
          accessibilityRole="button"
          style={styles.seeAll}
        >
          <Text style={[styles.link, { color }]}>See all</Text>
          <Icon name="chevron-forward" size={14} color={color} />
        </Pressable>
      </View>

      {announcements.length ? (
        announcements.map((item, index) => (
          <DataCard
            key={recordText(item, 'id') || `announcement-${index}`}
            title={recordText(item, 'title') || 'School update'}
            subtitle={`${recordText(item, 'date') || 'Recently'} · ${recordText(item, 'author') || 'School administration'}`}
            detail={recordText(item, 'content', 'message')}
            badge={recordText(item, 'priority')}
            icon="megaphone-outline"
            color={color}
          />
        ))
      ) : (
        <EmptyState message="There are no school updates yet." icon="megaphone-outline" />
      )}

      <Pressable onPress={() => onOpen('learning')} accessibilityRole="button">
        <Panel style={styles.quickLink}>
          <View style={[styles.quickIcon, { backgroundColor: tintColor(color, 0.12) }]}>
            <Icon name="book-outline" size={20} color={color} />
          </View>
          <View style={styles.quickText}>
            <Text style={[styles.quickTitle, { color: palette.text }]}>Continue learning</Text>
            <Text style={[styles.quickSubtitle, { color: palette.muted }]}>
              Open your assignments, grades and lessons
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={palette.muted} />
        </Panel>
      </Pressable>
    </Stack>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 22,
    flexDirection: 'row',
    overflow: 'hidden',
    padding: 22,
  },
  bannerText: { flex: 1, gap: 7 },
  bannerEyebrow: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  bannerTitle: { color: '#ffffff', fontSize: 27, fontWeight: '900' },
  bannerCaption: { color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 19, maxWidth: 320 },
  bannerGlyph: { justifyContent: 'center', marginLeft: 8 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  seeAll: { alignItems: 'center', flexDirection: 'row', gap: 2 },
  link: { fontSize: 12, fontWeight: '800' },
  quickLink: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  quickIcon: {
    alignItems: 'center',
    borderRadius: 12,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  quickText: { flex: 1, gap: 3 },
  quickTitle: { fontSize: 16, fontWeight: '800' },
  quickSubtitle: { fontSize: 12, lineHeight: 17 },
});
