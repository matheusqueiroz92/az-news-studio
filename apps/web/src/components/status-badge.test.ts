import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  it('renderiza texto desconhecido sem selo', () => {
    const html = renderToStaticMarkup(
      createElement(StatusBadge, { value: 'AZ News' }),
    );

    expect(html).toBe('AZ News');
  });
});
