'use client';

import { Button } from '@/components/ui/button';

import { applyTheme, resolveTheme, THEME_STORAGE_KEY } from './theme';

export function ThemeToggle() {
  function onClick() {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const current = resolveTheme(stored, systemDark);
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(document.documentElement, next);
  }

  return (
    <Button type="button" variant="outline" onClick={onClick}>
      Alternar tema
    </Button>
  );
}
