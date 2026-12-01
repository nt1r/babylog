import { type LucideIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { create } from 'zustand';
import { DARK_THEME_COLOR, LIGHT_THEME_COLOR, THEME_STORAGE_KEY } from '@/scripts/theme-boot-script';

type ThemeMode = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

interface ThemeModeOption {
  readonly value: ThemeMode;
  readonly label: string;
  readonly description: string;
  readonly commandLabel: string;
  readonly commandHint: string;
  readonly keywords: string;
  readonly icon: LucideIcon;
}

/** 主题模式单一元数据事实来源，统一供顶部切换器、设置页外观卡与快捷命令面板复用。 */
export const THEME_MODE_OPTIONS: ReadonlyArray<ThemeModeOption> = [
  {
    value: 'light',
    label: '浅色模式',
    description: '温暖明亮，适合白天浏览。',
    commandLabel: '切换为浅色模式',
    commandHint: '白天温暖暖米白',
    keywords: '浅色 明亮 亮色 主题 theme light',
    icon: SunIcon,
  },
  {
    value: 'dark',
    label: '深色护眼',
    description: '柔和暗调，夜间喂奶不刺眼。',
    commandLabel: '切换为深色护眼模式',
    commandHint: '夜间喂奶不刺眼',
    keywords: '深色 暗色 夜间 护眼 主题 theme dark',
    icon: MoonIcon,
  },
  {
    value: 'system',
    label: '跟随系统',
    description: '随设备系统深浅色自动切换。',
    commandLabel: '外观跟随系统',
    commandHint: '自动适配深浅色',
    keywords: '系统 自动 主题 theme system',
    icon: MonitorIcon,
  },
];

export const THEME_MODE_LABELS: Readonly<Record<ThemeMode, string>> = Object.fromEntries(
  THEME_MODE_OPTIONS.map((option) => [option.value, option.label]),
) as Record<ThemeMode, string>;

function readStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // 忽略隐私模式或禁用本地存储时的读取异常
  }
  return 'system';
}

function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyThemeToDom(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveThemeMode(mode);
  if (typeof document === 'undefined') return resolved;

  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.classList.toggle('light', resolved === 'light');
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-mode', mode);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }

  return resolved;
}

interface PreferencesState {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  syncSystemTheme: () => void;
}

const initialMode = readStoredThemeMode();

/** 主题偏好 Zustand Store，负责 localStorage 持久化与 DOM data-theme / theme-color 同步。 */
export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  themeMode: initialMode,
  resolvedTheme: resolveThemeMode(initialMode),

  setThemeMode: (mode) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // 忽略本地存储写入异常，保持内存态切换可用
    }
    const resolvedTheme = applyThemeToDom(mode);
    set({ themeMode: mode, resolvedTheme });
  },

  syncSystemTheme: () => {
    const mode = get().themeMode;
    if (mode !== 'system') return;
    const resolvedTheme = applyThemeToDom('system');
    set({ resolvedTheme });
  },
}));
