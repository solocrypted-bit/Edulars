import { Platform } from 'react-native';

export type AccountRole = 'admin' | 'teacher' | 'student' | 'parent';

export type MobileUser = {
  id: string;
  name: string;
  email?: string;
  role: AccountRole;
  schoolId: string;
};

export type MobileData = {
  overview: Record<string, unknown>;
  students: Record<string, unknown>[];
  teachers: Record<string, unknown>[];
  classes: Record<string, unknown>[];
  assignments: Record<string, unknown>[];
  assignmentSubmissions: Record<string, unknown>[];
  grades: Record<string, unknown>[];
  lessonPlans: Record<string, unknown>[];
  attendance: Record<string, unknown>[];
  announcements: Record<string, unknown>[];
  library: Record<string, unknown>[];
  borrowedBooks: Record<string, unknown>[];
  timetable: Record<string, unknown>[];
  messages: Record<string, unknown>[];
  fees: Record<string, unknown>[];
  payments: Record<string, unknown>[];
  invoices: Record<string, unknown>[];
  settings: Record<string, unknown>;
};

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__
    ? Platform.OS === 'android'
      ? 'http://10.0.2.2:5000/api'
      : 'http://localhost:5000/api'
    : 'https://edulars-api.onrender.com/api');

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  token?: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('Authorization', `Bearer ${token}`);
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      `Could not connect to bloomEd at ${API_BASE_URL}. Check your network and API address.`,
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }
  return body as T;
}

function asRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' && item !== null,
      )
    : [];
}

export async function loadMobileData(
  token: string,
  role: AccountRole,
): Promise<MobileData> {
  const paths: Record<string, string> = {
    overview: '/dashboard',
    students: '/students',
    teachers: '/teachers',
    classes: '/classes',
    assignments: '/assignments',
    grades: '/academics/grades',
    lessonPlans: '/academics/lesson-plans',
    attendance: '/academics/attendance',
    announcements: '/school-life/announcements',
    library: '/school-life/library',
    timetable: '/school-life/timetable',
    messages: '/school-life/messages',
    settings: '/settings',
  };

  if (['admin', 'student', 'parent'].includes(role)) {
    paths.fees = '/finance/fees';
  }
  if (['admin', 'parent'].includes(role)) {
    paths.payments = '/finance/payments';
    paths.invoices = '/finance/invoices';
  }
  if (['admin', 'teacher', 'student'].includes(role)) {
    paths.assignmentSubmissions = '/assignment-submissions';
  }
  paths.borrowedBooks = '/school-life/library/borrowed';

  const entries = await Promise.all(
    Object.entries(paths).map(async ([key, path]) => [
      key,
      await apiRequest<unknown>(path, token),
    ] as const),
  );
  const records = Object.fromEntries(entries);
  const overview =
    typeof records.overview === 'object' && records.overview !== null &&
    'overview' in records.overview &&
    typeof records.overview.overview === 'object' &&
    records.overview.overview !== null
      ? (records.overview.overview as Record<string, unknown>)
      : {};

  return {
    overview,
    students: asRecords(records.students),
    teachers: asRecords(records.teachers),
    classes: asRecords(records.classes),
    assignments: asRecords(records.assignments),
    assignmentSubmissions: asRecords(records.assignmentSubmissions),
    grades: asRecords(records.grades),
    lessonPlans: asRecords(records.lessonPlans),
    attendance: asRecords(records.attendance),
    announcements: asRecords(records.announcements),
    library: asRecords(records.library),
    borrowedBooks: asRecords(records.borrowedBooks),
    timetable: asRecords(records.timetable),
    messages: asRecords(records.messages),
    fees: asRecords(records.fees),
    payments: asRecords(records.payments),
    invoices: asRecords(records.invoices),
    settings:
      typeof records.settings === 'object' && records.settings !== null
        ? (records.settings as Record<string, unknown>)
        : {},
  };
}
