import { View } from 'react-native';
import { ChoiceRow, DataCard, EmptyState, Heading, Stack, type IoniconName } from '../components';
import { recordText } from '../types';
import type { MobileData, MobileUser } from '../api';
import type { SchoolView } from '../types';

const VIEW_ICONS: Record<SchoolView, IoniconName> = {
  students: 'people-outline',
  teachers: 'person-outline',
  classes: 'business-outline',
};

export function SchoolScreen({
  user,
  data,
  color,
  selected,
  onSelect,
}: {
  user: MobileUser;
  data: MobileData;
  color: string;
  selected: SchoolView;
  onSelect: (view: SchoolView) => void;
}) {
  const views: { id: SchoolView; label: string; records: Record<string, unknown>[] }[] = [
    { id: 'students', label: 'Students', records: data.students },
    { id: 'teachers', label: 'Staff', records: data.teachers },
    { id: 'classes', label: 'Classes', records: data.classes },
  ];
  const active = views.find((view) => view.id === selected) || views[0];

  return (
    <Stack>
      <Heading
        title="School directory"
        subtitle={`Records available to your ${user.role} account.`}
        icon="business-outline"
        color={color}
      />
      <ChoiceRow
        items={views.map(({ id, label }) => ({ id, label, icon: VIEW_ICONS[id] }))}
        selected={selected}
        color={color}
        onSelect={(id) => onSelect(id as SchoolView)}
      />
      {active.records.length ? (
        active.records.map((record, index) => (
          <View key={recordText(record, 'id') || `${selected}-${index}`}>
            <DataCard
              title={recordText(record, 'name', 'title') || active.label.slice(0, -1)}
              subtitle={
                selected === 'students'
                  ? `${recordText(record, 'className')} · ${recordText(record, 'gradeLevel', 'grade')}`
                  : selected === 'teachers'
                    ? `${recordText(record, 'subject')} · ${Array.isArray(record.classNames) ? record.classNames.join(', ') : ''}`
                    : `${recordText(record, 'formTeacher') || 'Class'} · ${recordText(record, 'room')}`
              }
              detail={
                selected === 'students'
                  ? `Attendance ${recordText(record, 'attendance', 'status') || '—'}`
                  : undefined
              }
              badge={recordText(record, 'status')}
              icon={VIEW_ICONS[selected]}
              color={color}
            />
          </View>
        ))
      ) : (
        <EmptyState
          message={`No ${active.label.toLowerCase()} are available for this account.`}
          icon={VIEW_ICONS[selected]}
        />
      )}
    </Stack>
  );
}
