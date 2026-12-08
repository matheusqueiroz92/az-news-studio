import { readFileSync } from 'node:fs';
import path from 'node:path';

import { renderCssVariables } from '@az-news/design-tokens';
import { describe, expect, it } from 'vitest';

import tokens from '@az-news/design-tokens/tokens.json' with { type: 'json' };

describe('tokens.css', () => {
  it('deve gerar o bloco de variáveis igual à saída dos tokens', () => {
    const css = readFileSync(path.join(import.meta.dirname, 'tokens.css'), 'utf8');

    expect(css).toBe(renderCssVariables(tokens));
  });
});
