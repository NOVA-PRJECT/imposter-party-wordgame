export interface ThemeOption {
  id: string;
  name: string;
  previewColors: { bg: string; surface: string; accent: string; text: string };
}
export const THEMES: ThemeOption[] = [
  {
    id: 'light',
    name: 'Sunday paper',
    previewColors: {
      bg: '#f5f2e9',
      surface: '#fffdf7',
      accent: '#ce4427',
      text: '#282a22',
    },
  },
  {
    id: 'dark',
    name: 'After hours',
    previewColors: {
      bg: '#191c19',
      surface: '#242824',
      accent: '#ff9678',
      text: '#f5f2e9',
    },
  },
  {
    id: 'matcha',
    name: 'Matcha club',
    previewColors: {
      bg: '#eaf0df',
      surface: '#f5f8eb',
      accent: '#375b3d',
      text: '#273729',
    },
  },
  {
    id: 'space-red',
    name: 'Red herring',
    previewColors: {
      bg: '#291c21',
      surface: '#38262d',
      accent: '#ffa8a0',
      text: '#fff1e8',
    },
  },
  {
    id: 'vaporwave',
    name: 'Lilac hour',
    previewColors: {
      bg: '#eeebf7',
      surface: '#faf7ff',
      accent: '#6950b3',
      text: '#352d49',
    },
  },
  {
    id: 'emerald',
    name: 'Forest table',
    previewColors: {
      bg: '#142d25',
      surface: '#203c31',
      accent: '#d3e7a2',
      text: '#f1f5e8',
    },
  },
  {
    id: 'ocean',
    name: 'Blue note',
    previewColors: {
      bg: '#e6eef4',
      surface: '#f6faff',
      accent: '#245987',
      text: '#233746',
    },
  },
];
const LOCAL_STORAGE_KEY = 'selectedTheme';
export function getSavedTheme(): string {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (THEMES.some((theme) => theme.id === saved)) return saved!;
  } catch {
    /* Use paper when storage is blocked. */
  }
  return 'light';
}
export function applyTheme(id: string) {
  if (typeof window === 'undefined') return;
  const theme = THEMES.find((theme) => theme.id === id) ?? THEMES[0];
  document.documentElement.setAttribute('data-theme', theme.id);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, theme.id);
  } catch {
    /* The style still applies for this visit. */
  }
}
