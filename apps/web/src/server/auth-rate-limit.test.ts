import { randomInt } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./container', () => ({
  getContainer: () => ({
    env: {
      BETTER_AUTH_SECRET: '0123456789abcdef0123456789abcdef',
      BETTER_AUTH_URL: 'http://localhost:3000',
    },
    db: {},
    users: { findByEmail: async () => null },
    audit: { record: async () => ({ ok: true, value: undefined }) },
    mailer: { send: async () => undefined },
    logger: { error: () => undefined },
  }),
}));

vi.mock('better-auth/adapters/drizzle', async () => {
  const { memoryAdapter } = await import('better-auth/adapters/memory');
  return {
    drizzleAdapter: () => memoryAdapter({}),
  };
});

import { getAuth } from './auth';

const base = 'http://localhost:3000';

function request(ip: string): Request {
  return new Request(`${base}/api/auth/sign-in/magic-link`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: base,
      'x-forwarded-for': ip,
    },
    body: JSON.stringify({ email: 'ada@aznews.com.br' }),
  });
}

describe('limite de tentativas por IP', () => {
  it('deve contar IPs diferentes em separado no pedido de link', async () => {
    const suffix = randomInt(1, 200);
    const firstIp = `203.0.113.${suffix}`;
    const secondIp = `198.51.100.${suffix}`;
    const auth = getAuth();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await auth.handler(request(firstIp));
      expect(response.status).toBe(200);
    }

    expect((await auth.handler(request(firstIp))).status).toBe(429);
    expect((await auth.handler(request(secondIp))).status).toBe(200);
  });
});
