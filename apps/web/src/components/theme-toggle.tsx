'use client';

import { Moon, Sun } from 'lucide-react';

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
    <Button
      type="button"
      variant="outline"
      className="shrink-0 px-2"
      aria-label="Alternar tema"
      onClick={onClick}
    >
      <Sun aria-hidden="true" className="dark:hidden" />
      <Moon aria-hidden="true" className="hidden dark:inline" />
      <span className="hidden sm:inline">Alternar tema</span>
    </Button>
  );
}
