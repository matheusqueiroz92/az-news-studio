import { describe, expect, it } from 'vitest';

import { applyTheme, resolveTheme, themeBootScript } from './theme';

function runBoot(stored: string | null, systemDark: boolean): boolean {
  const classes = new Set<string>();
  const browser = globalThis as unknown as {
    document: unknown;
    localStorage: unknown;
    window: unknown;
  };
  const previous = {
    document: browser.document,
    localStorage: browser.localStorage,
    window: browser.window,
  };
  browser.document = {
    documentElement: {
      classList: {
        toggle(token: string, force: boolean) {
          if (force) classes.add(token);
          else classes.delete(token);
        },
      },
    },
  };
  browser.localStorage = { getItem: () => stored };
  browser.window = { matchMedia: () => ({ matches: systemDark }) };
  try {
    new Function(themeBootScript)();
    return classes.has('dark');
  } finally {
    browser.document = previous.document;
    browser.localStorage = previous.localStorage;
    browser.window = previous.window;
  }
}

function apply(stored: string | null, systemDark: boolean): boolean {
  const classes = new Set<string>();
  applyTheme(
    {
      classList: {
        toggle(token: string, force: boolean) {
          if (force) classes.add(token);
          else classes.delete(token);
        },
      },
    },
    resolveTheme(stored, systemDark),
  );
  return classes.has('dark');
}

describe('tema', () => {
  it('deve marcar o documento com a classe dark quando a escolha é escuro', () => {
    expect(runBoot('dark', false)).toBe(true);
    expect(apply('dark', false)).toBe(true);
    expect(runBoot('light', true)).toBe(false);
    expect(apply('light', true)).toBe(false);
  });

  it('deve seguir o tema do sistema quando não há escolha salva', () => {
    expect(runBoot(null, true)).toBe(true);
    expect(apply(null, true)).toBe(true);
    expect(runBoot(null, false)).toBe(false);
    expect(apply(null, false)).toBe(false);
  });
});
