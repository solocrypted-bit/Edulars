// Shared bloomEd design tokens.
// The same green brand scale that the web application and super-admin console use,
// so all three surfaces read as one product.

export type ThemeMode = 'light' | 'dark';

export type Palette = {
  mode: ThemeMode;
  isDark: boolean;
  /** Screen background. */
  background: string;
  /** Card / panel surface. */
  surface: string;
  /** Recessed surface (inputs, empty states). */
  surfaceMuted: string;
  /** Top-most surface (modal sheets). */
  elevated: string;
  /** Hairline borders. */
  border: string;
  /** Primary text. */
  text: string;
  /** Secondary text. */
  textSecondary: string;
  /** Muted / helper text. */
  muted: string;
  /** Text placed on top of a brand-colored surface. */
  onBrand: string;
  /** Default brand color (overridden per school once signed in). */
  brand: string;
  danger: string;
  dangerSurface: string;
  dangerBorder: string;
  success: string;
  successSurface: string;
  successBorder: string;
  /** Modal backdrop. */
  overlay: string;
  /** Color used for soft shadows. */
  shadow: string;
};

/** bloomEd brand green — matches the web app's default school color. */
export const BRAND_COLOR = '#16a34a';

export const lightPalette: Palette = {
  mode: 'light',
  isDark: false,
  background: '#f4f6fb',
  surface: '#ffffff',
  surfaceMuted: '#f8fafc',
  elevated: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  textSecondary: '#334155',
  muted: '#64748b',
  onBrand: '#ffffff',
  brand: BRAND_COLOR,
  danger: '#b42318',
  dangerSurface: '#fff1f0',
  dangerBorder: '#ffd0cc',
  success: '#16794b',
  successSurface: '#effaf4',
  successBorder: '#cbeed8',
  overlay: 'rgba(15,23,42,0.45)',
  shadow: '#0f172a',
};

export const darkPalette: Palette = {
  mode: 'dark',
  isDark: true,
  background: '#0b1220',
  surface: '#131c2e',
  surfaceMuted: '#0f172a',
  elevated: '#1b2436',
  border: '#273449',
  text: '#e8eef7',
  textSecondary: '#cbd5e1',
  muted: '#94a3b8',
  onBrand: '#ffffff',
  brand: '#34d399',
  danger: '#fca5a5',
  dangerSurface: '#3a1d1d',
  dangerBorder: '#5b2a2a',
  success: '#6ee7b7',
  successSurface: '#12281f',
  successBorder: '#1f4736',
  overlay: 'rgba(2,6,23,0.62)',
  shadow: '#000000',
};

export const radius = { sm: 10, md: 13, lg: 18, xl: 22 } as const;

/** Widest the content column is allowed to grow on tablets / landscape. */
export const MAX_CONTENT_WIDTH = 900;

export function validSchoolColor(value: unknown): string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : BRAND_COLOR;
}

export function tintColor(color: string, opacity: number): string {
  const valid = validSchoolColor(color);
  const channels = valid.slice(1).match(/.{2}/g);
  if (!channels) return `rgba(22, 163, 74, ${opacity})`;
  const [red, green, blue] = channels.map((channel) => Number.parseInt(channel, 16));
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export function displayValue(value: unknown, fallback = '—'): string {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

export function formatNaira(value: unknown): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '₦0';
  return `₦${amount.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
}
