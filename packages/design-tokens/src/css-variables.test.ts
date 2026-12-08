import { describe, expect, it } from 'vitest';

import delivered from '../tokens.json' with { type: 'json' };
import { cssVariables, renderCssVariables } from './index.js';

const brandHex = {
  'azul-az': '#1e2bd9',
  'vermelho-az': '#d7000f',
  marinho: '#0b0c3a',
} as const;

function withoutRole(role: string): unknown {
  const copy = structuredClone(delivered);
  return {
    ...copy,
    color: {
      ...copy.color,
      tokens: copy.color.tokens.filter((token) => token.name !== role),
    },
  };
}

function withoutTheme(id: string): unknown {
  const copy = structuredClone(delivered);
  return {
    ...copy,
    color: {
      ...copy.color,
      themes: copy.color.themes.filter((theme) => theme.id !== id),
    },
  };
}

function tokenColor(name: string, theme: 'light' | 'dark'): string {
  const token = delivered.color.tokens.find((item) => item.name === name);
  if (token === undefined) {
    throw new Error(name);
  }
  return token.value[theme];
}

function themeBlock(css: string, selector: ':root' | '.dark'): string {
  const start = css.indexOf(`${selector} {`);
  const open = start < 0 ? -1 : css.indexOf('{', start);
  const close = open < 0 ? -1 : css.indexOf('}', open);
  if (start < 0 || close < 0) {
    throw new Error(`seletor ${selector} ausente`);
  }
  return css.slice(open + 1, close);
}

function prop(block: string, name: string): string {
  const match = block.match(new RegExp(`${name}: ([^;]+);`));
  const value = match?.[1];
  if (value === undefined) {
    throw new Error(`variável ${name} ausente`);
  }
  return value;
}

describe('renderCssVariables', () => {
  it('deve falhar quando falta o tema claro, o tema escuro ou um papel obrigatório', () => {
    for (const role of [
      'primaria',
      'destaque',
      'perigo',
      'sucesso',
      'alerta',
    ]) {
      expect(() => renderCssVariables(withoutRole(role))).toThrow(
        new RegExp(role),
      );
    }

    expect(() => renderCssVariables(withoutTheme('light'))).toThrow(
      /tema claro/,
    );
    expect(() => renderCssVariables(withoutTheme('dark'))).toThrow(
      /tema escuro/,
    );
    expect(() => renderCssVariables({})).toThrow(/tema claro/);
    expect(() =>
      renderCssVariables({
        ...delivered,
        color: { ...delivered.color, tokens: null },
      }),
    ).toThrow(/primaria/);
    expect(() =>
      renderCssVariables({
        ...delivered,
        color: {
          ...delivered.color,
          tokens: [
            {
              name: 'primaria',
              value: { light: tokenColor('primaria', 'light') },
            },
          ],
        },
      }),
    ).toThrow(/tema escuro/);
    expect(() =>
      renderCssVariables({ ...delivered, spacing: { tokens: [{}] } }),
    ).toThrow(/espaço/);
    expect(() =>
      renderCssVariables({
        ...delivered,
        type: {
          families: {
            display: delivered.type.families.display,
            sans: delivered.type.families.sans,
          },
        },
      }),
    ).toThrow(/serif/);
  });

  it('deve emitir --primary a partir de primaria e não a partir de vermelho-az', () => {
    const css = renderCssVariables(delivered);

    for (const [theme, selector] of [
      ['light', ':root'],
      ['dark', '.dark'],
    ] as const) {
      const block = themeBlock(css, selector);
      expect(prop(block, '--primary')).toBe(tokenColor('primaria', theme));
      expect(prop(block, '--primary')).toBe(prop(block, '--primaria'));
      expect(prop(block, '--primary')).not.toBe(
        tokenColor('vermelho-az', theme),
      );
    }
  });

  it('deve emitir --destructive a partir de perigo e não a partir de vermelho-az', () => {
    const css = renderCssVariables(delivered);

    for (const [theme, selector] of [
      ['light', ':root'],
      ['dark', '.dark'],
    ] as const) {
      const block = themeBlock(css, selector);
      expect(prop(block, '--destructive')).toBe(tokenColor('perigo', theme));
      expect(prop(block, '--destructive')).not.toBe(
        tokenColor('vermelho-az', theme),
      );
    }
  });

  it('deve emitir destaque, sucesso e alerta nos dois temas', () => {
    const css = renderCssVariables(delivered);

    for (const [theme, selector] of [
      ['light', ':root'],
      ['dark', '.dark'],
    ] as const) {
      const block = themeBlock(css, selector);
      for (const role of ['destaque', 'sucesso', 'alerta'] as const) {
        expect(prop(block, `--${role}`)).toBe(tokenColor(role, theme));
      }
    }
  });

  it('deve emitir --accent a partir de primaria-suave e nenhum alias do shadcn a partir de destaque ou vermelho-az', () => {
    const css = renderCssVariables(delivered);
    const ownColors = new Set(
      delivered.color.tokens.map((token) => token.name),
    );

    for (const [theme, selector] of [
      ['light', ':root'],
      ['dark', '.dark'],
    ] as const) {
      const block = themeBlock(css, selector);
      expect(prop(block, '--accent')).toBe(tokenColor('primaria-suave', theme));
      expect(prop(block, '--accent-foreground')).toBe(
        tokenColor('texto', theme),
      );

      for (const match of block.matchAll(/--([\w-]+): ([^;]+);/g)) {
        const name = match[1];
        const value = match[2];
        if (name === undefined || value === undefined || ownColors.has(name)) {
          continue;
        }
        expect(value, `--${name}`).not.toBe(tokenColor('destaque', theme));
        expect(value, `--${name}`).not.toBe(tokenColor('vermelho-az', theme));
      }
    }
  });

  it('deve manter azul-az, vermelho-az e marinho como estão no arquivo', () => {
    const css = renderCssVariables(delivered);

    for (const [theme, selector] of [
      ['light', ':root'],
      ['dark', '.dark'],
    ] as const) {
      const block = themeBlock(css, selector);
      expect(tokenColor('azul-az', theme).toLowerCase()).toBe(
        brandHex['azul-az'],
      );
      expect(tokenColor('vermelho-az', theme).toLowerCase()).toBe(
        brandHex['vermelho-az'],
      );
      expect(prop(block, '--azul-az')).toBe(tokenColor('azul-az', theme));
      expect(prop(block, '--vermelho-az')).toBe(
        tokenColor('vermelho-az', theme),
      );
      expect(prop(block, '--marinho')).toBe(tokenColor('marinho', theme));
    }

    expect(tokenColor('marinho', 'light').toLowerCase()).toBe(brandHex.marinho);
  });

  it('deve emitir background, foreground, card, border, ring e sidebar a partir dos tokens', () => {
    const css = renderCssVariables(delivered);
    const aliases = [
      ['--background', 'fundo'],
      ['--foreground', 'texto'],
      ['--card', 'superficie'],
      ['--border', 'borda'],
      ['--ring', 'primaria'],
      ['--sidebar', 'marinho'],
    ] as const;

    for (const [theme, selector] of [
      ['light', ':root'],
      ['dark', '.dark'],
    ] as const) {
      const block = themeBlock(css, selector);
      for (const [cssName, tokenName] of aliases) {
        expect(prop(block, cssName)).toBe(tokenColor(tokenName, theme));
      }
    }
  });

  it('deve emitir a inclinação da etiqueta e da logo em :root', () => {
    const css = renderCssVariables(delivered);
    const root = themeBlock(css, ':root');

    for (const token of delivered.angulo.tokens) {
      expect(prop(root, `--${token.name}`)).toBe(token.value);
    }

    const dark = themeBlock(css, '.dark');
    expect(dark).not.toContain('--inclinacao-etiqueta');
    expect(dark).not.toContain('--inclinacao-logo');
  });

  it('deve emitir espaço, raio e as três famílias de fonte', () => {
    const css = renderCssVariables(delivered);
    const root = themeBlock(css, ':root');

    for (const token of delivered.spacing.tokens) {
      expect(prop(root, `--${token.name}`)).toBe(token.value);
    }
    for (const token of delivered.radius.tokens) {
      expect(prop(root, `--${token.name}`)).toBe(token.value);
    }

    expect(prop(root, '--font-display')).toBe(delivered.type.families.display);
    expect(prop(root, '--font-sans')).toBe(delivered.type.families.sans);
    expect(prop(root, '--font-serif')).toBe(delivered.type.families.serif);
    expect(themeBlock(css, '.dark')).not.toContain('--font-display');
  });

  it('deve emitir só cores que já estão no tokens.json', () => {
    const css = renderCssVariables(delivered);
    const source = JSON.stringify(delivered).toLowerCase();
    const colors = css.match(/#[0-9a-fA-F]{3,8}/g) ?? [];

    expect(colors.length).toBeGreaterThan(0);
    for (const color of colors) {
      expect(source).toContain(color.toLowerCase());
    }
  });

  it('deve publicar o css dos tokens entregues', () => {
    expect(cssVariables).toBe(renderCssVariables(delivered));
    expect(cssVariables).toContain(':root {');
    expect(cssVariables).toContain('.dark {');
  });
});
