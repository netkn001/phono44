export type ThemePreference = 'system' | 'dark' | 'light' | 'verdant';
export type ResolvedTheme = 'dark' | 'light' | 'verdant';

export const THEME_STORAGE_KEY = 'phono44_theme_v1';

export interface ThemeOptionMeta {
  id: ThemePreference;
  label: string;
  shortLabel: string;
  description: string;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
  previewInk: string;
}

export const THEME_OPTIONS: readonly ThemeOptionMeta[] = [
  {
    id: 'system',
    label: '跟随系统',
    shortLabel: '系统',
    description: '自动匹配操作系统浅色 / 深色偏好',
    previewBg: 'linear-gradient(135deg, #fafaf9 50%, #090c12 50%)',
    previewCard: '#ffffff',
    previewAccent: '#b45309',
    previewInk: '#1f2328',
  },
  {
    id: 'dark',
    label: '深色星空',
    shortLabel: '深色',
    description: '经典夜空与星光金色高对比配色',
    previewBg: '#090c12',
    previewCard: '#111622',
    previewAccent: '#f5b841',
    previewInk: '#f1f5f9',
  },
  {
    id: 'light',
    label: '标准浅色',
    shortLabel: '浅色',
    description: '清爽日光纸感与暖琥珀强调色',
    previewBg: '#fafaf9',
    previewCard: '#ffffff',
    previewAccent: '#b45309',
    previewInk: '#1f2328',
  },
  {
    id: 'verdant',
    label: 'Verdant Light',
    shortLabel: 'Verdant',
    description: 'anterm 森语浅绿 · 象牙至薄荷渐变',
    previewBg: 'linear-gradient(180deg, #fffef7 0%, #eefbf2 100%)',
    previewCard: '#ffffff',
    previewAccent: '#269e4a',
    previewInk: '#24362a',
  },
] as const;

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'dark' || raw === 'light' || raw === 'verdant') {
    return raw;
  }
  return 'system';
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return preference;
}

export function getMetaColorScheme(
  preference: ThemePreference,
): 'light dark' | 'dark' | 'light' {
  if (preference === 'system') return 'light dark';
  return preference === 'dark' ? 'dark' : 'light';
}

export function getThemeColorHex(resolved: ResolvedTheme): string {
  switch (resolved) {
    case 'dark':
      return '#090c12';
    case 'verdant':
      return '#fffef7';
    case 'light':
      return '#fafaf9';
  }
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function loadThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    if (preference === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // 隐私模式或禁存环境下仍照常切换界面主题，仅跳过持久化
  }
}

export function applyThemeToDocument(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  const resolved = resolveTheme(preference, systemPrefersDark);
  if (typeof document === 'undefined') return resolved;

  const root = document.documentElement;
  if (preference === 'system') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = preference;
  }

  const colorSchemeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (colorSchemeMeta) {
    colorSchemeMeta.content = getMetaColorScheme(preference);
  }

  const themeColorHex = getThemeColorHex(resolved);
  const dynamicThemeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"][data-theme-dynamic]',
  );
  if (dynamicThemeColor) {
    dynamicThemeColor.content = themeColorHex;
  } else {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.dataset.themeDynamic = 'true';
    meta.content = themeColorHex;
    document.head.appendChild(meta);
  }

  return resolved;
}

export function subscribeSystemColorScheme(
  onChange: (prefersDark: boolean) => void,
): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = (event: MediaQueryListEvent) => {
    onChange(event.matches);
  };
  mql.addEventListener('change', handler);
  return () => mql.removeEventListener('change', handler);
}

export function subscribeThemeStorage(
  onChange: (preference: ThemePreference) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      onChange(parseThemePreference(event.newValue));
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
