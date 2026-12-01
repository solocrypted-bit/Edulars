import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ActionButton,
  ChoiceChip,
  DataCard,
  EmptyState,
  Heading,
  Icon,
  Panel,
  Stack,
  type IoniconName,
} from '../components';
import { useTheme } from '../ThemeContext';
import { formatNaira } from '../theme';
import { recordText, todayString } from '../types';
import type { MobileData, MobileUser } from '../api';
import type { LearningView, ModalMode } from '../types';

const VIEW_ICONS: Record<LearningView, IoniconName> = {
  assignments: 'document-text-outline',
  grades: 'stats-chart-outline',
  lessons: 'reader-outline',
  attendance: 'checkmark-done-outline',
  timetable: 'calendar-outline',
  fees: 'cash-outline',
  library: 'library-outline',
};

export function LearningScreen({
  user,
  data,
  color,
  selected,
  onSelect,
  onOpenForm,
  onMarkAttendance,
  submitting,
}: {
  user: MobileUser;
  data: MobileData;
  color: string;
  selected: LearningView;
  onSelect: (view: LearningView) => void;
  onOpenForm: (mode: Exclude<ModalMode, null>, assignment?: Record<string, unknown>) => void;
  onMarkAttendance: (student: Record<string, unknown>, present: boolean) => void;
  submitting: boolean;
}) {
  const { palette } = useTheme();
  const views: { id: LearningView; label: string }[] = [
    { id: 'assignments', label: 'Assignments' },
    { id: 'grades', label: 'Grades' },
    { id: 'lessons', label: 'Lessons' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'timetable', label: 'Timetable' },
    ...(user.role === 'admin' || user.role === 'parent' || user.role === 'student'
      ? [{ id: 'fees' as const, label: 'Fees' }]
      : []),
    { id: 'library', label: 'Library' },
  ];

  const actions: Partial<Record<LearningView, { label: string; mode: Exclude<ModalMode, null>; icon: IoniconName }>> = {
    assignments: { label: 'New assignment', mode: 'assignment', icon: 'add-circle-outline' },
    lessons: { label: 'New lesson note', mode: 'lesson', icon: 'add-circle-outline' },
  };
  const action = actions[selected];
  const canCreate = user.role === 'admin' || user.role === 'teacher';

  return (
    <Stack>
      <Heading
        title="Learning"
        subtitle="Classwork and academic progress."
        icon="book-outline"
        color={color}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceScroll}>
        {views.map((view) => (
          <ChoiceChip
            key={view.id}
            label={view.label}
            icon={VIEW_ICONS[view.id]}
            selected={selected === view.id}
            color={color}
            onPress={() => onSelect(view.id)}
          />
        ))}
      </ScrollView>
      {action && canCreate ? (
        <ActionButton
          title={action.label}
          color={color}
          icon={action.icon}
          onPress={() => onOpenForm(action.mode)}
        />
      ) : null}

      {selected === 'assignments' ? (
        data.assignments.length ? (
          data.assignments.map((item, index) => (
            <Stack key={recordText(item, 'id') || `assignment-${index}`}>
              <DataCard
                title={recordText(item, 'title') || 'Assignment'}
                subtitle={`${recordText(item, 'subject')} · ${recordText(item, 'className')}`}
                detail={`${recordText(item, 'description')}\nDue ${recordText(item, 'dueDate') || '—'}`}
                badge={recordText(item, 'status')}
                icon="document-text-outline"
                color={color}
              />
              {user.role === 'student' ? (
                <ActionButton
                  title="Submit response"
                  color={color}
                  secondary
                  icon="cloud-upload-outline"
                  onPress={() => onOpenForm('submission', item)}
                />
              ) : null}
            </Stack>
          ))
        ) : (
          <EmptyState message="No assignments are available." icon="document-text-outline" />
        )
      ) : null}

      {selected === 'grades' ? (
        data.grades.length ? (
          data.grades.map((item, index) => (
            <DataCard
              key={recordText(item, 'id') || `grade-${index}`}
              title={recordText(item, 'subject') || 'Subject'}
              subtitle={`${recordText(item, 'assessment')} · ${recordText(item, 'term')}`}
              detail={`Score: ${recordText(item, 'score')}%${recordText(item, 'remark') ? ` · ${recordText(item, 'remark')}` : ''}`}
              icon="stats-chart-outline"
              color={color}
            />
          ))
        ) : (
          <EmptyState message="No grades have been recorded yet." icon="stats-chart-outline" />
        )
      ) : null}

      {selected === 'lessons' ? (
        data.lessonPlans.length ? (
          data.lessonPlans.map((item, index) => (
            <DataCard
              key={recordText(item, 'id') || `lesson-${index}`}
              title={recordText(item, 'title', 'topic') || 'Lesson note'}
              subtitle={`${recordText(item, 'subject')} · ${recordText(item, 'className')}`}
              detail={recordText(item, 'content') || recordText(item, 'date')}
              badge={recordText(item, 'status')}
              icon="reader-outline"
              color={color}
            />
          ))
        ) : (
          <EmptyState message="No lesson notes are available." icon="reader-outline" />
        )
      ) : null}

      {selected === 'attendance' ? (
        user.role === 'admin' || user.role === 'teacher' ? (
          data.students.length ? (
            data.students.map((student, index) => {
              const today = data.attendance.find(
                (record) => record.studentId === student.id && record.date === todayString(),
              );
              const present = today?.present === true;
              const absent = today?.present === false;
              return (
                <Panel key={recordText(student, 'id') || `attendance-${index}`} style={styles.attendanceCard}>
                  <View style={styles.attendanceInfo}>
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {recordText(student, 'name')}
                    </Text>
                    <Text style={[styles.rowSubtitle, { color: palette.muted }]}>
                      {recordText(student, 'className')}
                    </Text>
                  </View>
                  <View style={styles.attendanceActions}>
                    <Pressable
                      disabled={submitting}
                      accessibilityRole="button"
                      accessibilityState={{ selected: present }}
                      onPress={() => onMarkAttendance(student, true)}
                      style={[
                        styles.attendanceButton,
                        {
                          backgroundColor: present ? palette.successSurface : palette.surfaceMuted,
                          borderColor: present ? palette.successBorder : palette.border,
                        },
                      ]}
                    >
                      <Icon
                        name="checkmark-circle"
                        size={14}
                        color={present ? palette.success : palette.muted}
                      />
                      <Text
                        style={[styles.attendanceButtonText, { color: present ? palette.success : palette.textSecondary }]}
                      >
                        Present
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={submitting}
                      accessibilityRole="button"
                      accessibilityState={{ selected: absent }}
                      onPress={() => onMarkAttendance(student, false)}
                      style={[
                        styles.attendanceButton,
                        {
                          backgroundColor: absent ? palette.dangerSurface : palette.surfaceMuted,
                          borderColor: absent ? palette.dangerBorder : palette.border,
                        },
                      ]}
                    >
                      <Icon
                        name="close-circle"
                        size={14}
                        color={absent ? palette.danger : palette.muted}
                      />
                      <Text
                        style={[styles.attendanceButtonText, { color: absent ? palette.danger : palette.textSecondary }]}
                      >
                        Absent
                      </Text>
                    </Pressable>
                  </View>
                </Panel>
              );
            })
          ) : (
            <EmptyState message="No students are available for attendance." icon="checkmark-done-outline" />
          )
        ) : data.attendance.length ? (
          data.attendance.map((item, index) => (
            <DataCard
              key={recordText(item, 'id') || `attendance-${index}`}
              title={recordText(item, 'date')}
              subtitle={`${recordText(item, 'studentName')} · ${recordText(item, 'className')}`}
              badge={item.present === true ? 'Present' : 'Absent'}
              icon="checkmark-done-outline"
              color={color}
            />
          ))
        ) : (
          <EmptyState message="No attendance records are available." icon="checkmark-done-outline" />
        )
      ) : null}

      {selected === 'timetable' ? (
        data.timetable.length ? (
          data.timetable.map((item, index) => (
            <DataCard
              key={recordText(item, 'id') || `period-${index}`}
              title={`${recordText(item, 'day')} · ${recordText(item, 'time', 'period')}`}
              subtitle={`${recordText(item, 'subject')} · ${recordText(item, 'className')}`}
              detail={`${recordText(item, 'teacher')}${recordText(item, 'room') ? ` · ${recordText(item, 'room')}` : ''}`}
              icon="calendar-outline"
              color={color}
            />
          ))
        ) : (
          <EmptyState message="The timetable is not available yet." icon="calendar-outline" />
        )
      ) : null}

      {selected === 'fees' ? (
        data.fees.length ? (
          data.fees.map((item, index) => (
            <DataCard
              key={recordText(item, 'id') || `fee-${index}`}
              title={`${recordText(item, 'type', 'term')} · ${recordText(item, 'studentName')}`}
              subtitle={`Amount ${formatNaira(item.amount)} · Paid ${formatNaira(item.paid)}`}
              detail={`Outstanding ${formatNaira(item.balance)}`}
              badge={recordText(item, 'status')}
              icon="cash-outline"
              color={color}
            />
          ))
        ) : (
          <EmptyState message="No fee records are available." icon="cash-outline" />
        )
      ) : null}

      {selected === 'library' ? (
        data.library.length ? (
          data.library.map((item, index) => (
            <DataCard
              key={recordText(item, 'id') || `book-${index}`}
              title={recordText(item, 'title') || 'Library book'}
              subtitle={`${recordText(item, 'author')} · ${recordText(item, 'category')}`}
              detail={`${recordText(item, 'availableCopies', 'available')} available`}
              icon="library-outline"
              color={color}
            />
          ))
        ) : (
          <EmptyState message="No library books are listed." icon="library-outline" />
        )
      ) : null}
    </Stack>
  );
}

const styles = StyleSheet.create({
  choiceScroll: { gap: 8, paddingRight: 12 },
  attendanceCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    padding: 12,
  },
  attendanceInfo: { flex: 1, gap: 3 },
  rowTitle: { fontSize: 14, fontWeight: '800' },
  rowSubtitle: { fontSize: 12 },
  attendanceActions: { flexDirection: 'row', gap: 6 },
  attendanceButton: {
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  attendanceButtonText: { fontSize: 10, fontWeight: '800' },
});
