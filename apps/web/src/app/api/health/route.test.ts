import { describe, expect, it } from 'vitest';

import { GET } from './route';

describe('GET /api/health', () => {
  it('deve responder 200 com { "status": "ok" } em GET /api/health', async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('deve não incluir variável de ambiente no corpo do health', async () => {
    const response = await GET();
    const body = await response.text();

    expect(body).not.toContain('DATABASE_URL');
    expect(body).not.toContain('WP_APP_PASSWORD');
    expect(body).not.toContain('BETTER_AUTH_SECRET');
    expect(body).not.toContain('postgres://');
    expect(body).not.toContain('redis://');
    expect(JSON.parse(body)).toEqual({ status: 'ok' });
  });
});
