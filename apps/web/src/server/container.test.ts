import { describe, expect, it } from 'vitest';

import { readWebEnv } from './container';

const appPassword = 'senha-super-secreta';
const webhookSecret = 'segredo-do-webhook';
const authSecret = '0123456789abcdef0123456789abcdef';

function completeEnv(): Record<string, string> {
  return {
    DATABASE_URL: 'postgres://studio@127.0.0.1:5432/studio',
    REDIS_URL: 'redis://127.0.0.1:6379',
    BETTER_AUTH_SECRET: authSecret,
    BETTER_AUTH_URL: 'https://studio.aznews.com.br',
    EMAIL_SERVER: 'smtp://127.0.0.1:1025',
    EMAIL_FROM: 'studio@aznews.com.br',
    WP_BASE_URL: 'http://127.0.0.1:8080',
    WP_USERNAME: 'studio',
    WP_APP_PASSWORD: appPassword,
    WP_WEBHOOK_SECRET: webhookSecret,
  };
}

describe('readWebEnv', () => {
  it('deve aceitar o ambiente do painel e assumir info quando o nível falta', () => {
    expect(readWebEnv(completeEnv())).toMatchObject({
      WP_USERNAME: 'studio',
      LOG_LEVEL: 'info',
    });
  });

  it('deve falhar citando só o nome quando a variável está ausente', () => {
    const source = completeEnv();
    delete source.DATABASE_URL;

    try {
      readWebEnv(source);
      expect.unreachable();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain('DATABASE_URL');
      expect(message).not.toContain(appPassword);
      expect(message).not.toContain(webhookSecret);
      expect(message).not.toContain(authSecret);
      expect(message).not.toContain('postgres://');
      expect(message).not.toContain('redis://');
    }
  });

  it('deve recusar BETTER_AUTH_SECRET com menos de 32 caracteres', () => {
    const source = completeEnv();
    const shortSecret = 'segredo-curto';
    source.BETTER_AUTH_SECRET = shortSecret;

    try {
      readWebEnv(source);
      expect.unreachable();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toContain('BETTER_AUTH_SECRET');
      expect(message).not.toContain(shortSecret);
    }
  });
});
