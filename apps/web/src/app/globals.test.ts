import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import tokens from '@az-news/design-tokens/tokens.json' with { type: 'json' };

const colorMap = {
  background: '--fundo',
  foreground: '--texto',
  card: '--superficie',
  'card-foreground': '--texto',
  popover: '--superficie',
  'popover-foreground': '--texto',
  primary: '--primaria',
  'primary-foreground': '--sobre-primaria',
  secondary: '--superficie-2',
  'secondary-foreground': '--texto',
  muted: '--superficie-2',
  'muted-foreground': '--texto-suave',
  accent: '--primaria-suave',
  'accent-foreground': '--texto',
  destructive: '--perigo',
  'destructive-foreground': '--sobre-primaria',
  border: '--borda',
  input: '--borda-forte',
  ring: '--primaria',
  sidebar: '--marinho',
  'sidebar-foreground': '--sobre-marinho',
  'sidebar-accent': '--marinho-ativo',
  'sidebar-accent-foreground': '--sobre-marinho',
} as const;

function themeBlock(css: string): string {
  const start = css.indexOf('@theme inline');
  const open = start < 0 ? -1 : css.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  throw new Error('bloco @theme inline ausente');
}

describe('globals.css', () => {
  const css = readFileSync(path.join(import.meta.dirname, 'globals.css'), 'utf8');
  const theme = themeBlock(css);

  it('deve apontar as cores do shadcn para os tokens, sem destaque nem vermelho-az', () => {
    expect(css).toContain('@custom-variant dark (&:is(.dark *))');
    expect(css).not.toMatch(/oklch\(/);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    for (const [name, variable] of Object.entries(colorMap)) {
      expect(theme).toContain(`--color-${name}: var(${variable})`);
    }

    expect(theme).not.toContain('destaque');
    expect(theme).not.toContain('vermelho-az');
    expect(theme).toContain('--radius-sm: var(--raio-sm)');
    expect(theme).toContain('--radius-md: var(--raio-md)');
    expect(theme).toContain('--radius-lg: var(--raio-lg)');
    expect(theme).toContain(
      `--font-sans: var(--font-inter), ${tokens.type.families.sans}`,
    );
    expect(theme).toContain(
      `--font-display: var(--font-archivo), ${tokens.type.families.display}`,
    );
    expect(theme).not.toContain('Newsreader');
  });
});
