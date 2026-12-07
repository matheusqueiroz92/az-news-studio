export const THEME_STORAGE_KEY = 'az-news-theme';

export type ThemeChoice = 'light' | 'dark';

export type ThemeRoot = {
  classList: {
    toggle: (token: string, force: boolean) => void;
  };
};

export function resolveTheme(
  stored: string | null,
  systemDark: boolean,
): ThemeChoice {
  if (stored === 'light' || stored === 'dark') return stored;
  return systemDark ? 'dark' : 'light';
}

export function applyTheme(root: ThemeRoot, theme: ThemeChoice): void {
  root.classList.toggle('dark', theme === 'dark');
}

// shortcut: o script repete a regra porque precisa rodar antes do paint, sem esperar o bundle.
export const themeBootScript = `(function(){try{var stored=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var systemDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var dark=stored==='dark'||(stored!=='light'&&systemDark);document.documentElement.classList.toggle('dark',dark);}catch(e){}})();`;
