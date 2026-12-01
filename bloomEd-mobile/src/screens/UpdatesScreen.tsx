import { ActionButton, DataCard, EmptyState, Heading, Stack } from '../components';
import { recordText } from '../types';
import type { MobileData, MobileUser } from '../api';

export function UpdatesScreen({
  user,
  data,
  color,
  onPost,
}: {
  user: MobileUser;
  data: MobileData;
  color: string;
  onPost: () => void;
}) {
  return (
    <Stack>
      <Heading
        title="School updates"
        subtitle="Announcements for your school community."
        icon="megaphone-outline"
        color={color}
      />
      {user.role === 'admin' || user.role === 'teacher' ? (
        <ActionButton
          title="Post an update"
          color={color}
          icon="add-circle-outline"
          onPress={onPost}
        />
      ) : null}
      {data.announcements.length ? (
        data.announcements.map((item, index) => (
          <DataCard
            key={recordText(item, 'id') || `notice-${index}`}
            title={recordText(item, 'title') || 'School update'}
            subtitle={`${recordText(item, 'date')} · ${recordText(item, 'author', 'createdByName')}`}
            detail={recordText(item, 'content', 'message')}
            badge={recordText(item, 'priority')}
            icon="megaphone-outline"
            color={color}
          />
        ))
      ) : (
        <EmptyState message="There are no announcements yet." icon="megaphone-outline" />
      )}
    </Stack>
  );
}
