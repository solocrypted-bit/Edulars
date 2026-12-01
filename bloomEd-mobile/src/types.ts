import type { AccountRole } from './api';

export type Tab = 'home' | 'school' | 'learning' | 'updates' | 'more';

export type LearningView =
  | 'assignments'
  | 'grades'
  | 'lessons'
  | 'attendance'
  | 'timetable'
  | 'fees'
  | 'library';

export type SchoolView = 'students' | 'teachers' | 'classes';

export type ModalMode = 'announcement' | 'assignment' | 'lesson' | 'submission' | null;

export type LoginMode = 'admin' | 'community';

export type LoginCredentials = {
  loginMode: LoginMode;
  email: string;
  schoolId: string;
  adminId: string;
  password: string;
};

export const ROLE_LABEL: Record<AccountRole, string> = {
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

/** Swatches offered when an administrator customises school branding. */
export const PRIMARY_COLORS = ['#16a34a', '#2563eb', '#7c3aed', '#c2410c', '#be123c', '#0f766e'];

export function recordText(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
}

export function todayString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}
