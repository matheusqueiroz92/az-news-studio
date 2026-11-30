import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';

import { config } from './proxy';

/** O utilitário do Next 16 compila o matcher como o proxy em runtime. */
function proxyReaches(pathname: string): boolean {
  return unstable_doesMiddlewareMatch({ config, url: pathname });
}

describe('proxy matcher', () => {
  it('deve deixar /api/webhooks e /api/health fora do proxy e alcançar o resto', () => {
    expect(proxyReaches('/api/webhooks/wordpress')).toBe(false);
    expect(proxyReaches('/api/health')).toBe(false);

    for (const pathname of [
      '/api/healthcheck',
      '/api/healthcare',
      '/api/webhooksfoo',
      '/usuarios',
      '/conexoes',
      '/api/auth/callback',
    ]) {
      expect(proxyReaches(pathname), pathname).toBe(true);
    }
  });
});
