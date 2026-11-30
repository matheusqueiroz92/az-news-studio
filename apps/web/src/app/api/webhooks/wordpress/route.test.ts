import { createHmac } from 'node:crypto';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const execute = vi.hoisted(() => vi.fn());

vi.mock('../../../../server/container', () => ({
  getContainer: () => ({
    env: { WP_WEBHOOK_SECRET: 'segredo-do-webhook' },
    logger: { error: () => undefined },
    recordWordpressWebhook: { execute },
  }),
}));

import { POST } from './route';

const SECRET = 'segredo-do-webhook';

const event = {
  event: 'post.published',
  postId: 42,
  url: 'https://homolog.aznews.com.br/obra-no-centro/',
  title: 'Prefeitura anuncia obra no centro',
  publishedAt: '2026-11-25T12:00:00+00:00',
} as const;

const RAW_EVENT = `{ "event" : "post.published" , "postId" : ${event.postId} , "url" : "${event.url}" , "title" : "${event.title}" , "publishedAt" : "${event.publishedAt}" }`;

function sign(body: string): string {
  const hex = createHmac('sha256', SECRET).update(body).digest('hex');
  return `sha256=${hex}`;
}

function post(body: string, signature?: string): Request {
  return new Request('http://localhost/api/webhooks/wordpress', {
    method: 'POST',
    headers: signature === undefined ? {} : { 'x-az-signature': signature },
    body,
  });
}

describe('POST /api/webhooks/wordpress', () => {
  beforeEach(() => {
    execute.mockReset();
    execute.mockResolvedValue({ ok: true, value: undefined });
  });

  it('deve responder com corpo vazio a partir do corpo cru', async () => {
    const response = await POST(post(RAW_EVENT, sign(RAW_EVENT)));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(execute).toHaveBeenCalledOnce();
    expect(execute).toHaveBeenCalledWith(event);
  });

  it('deve responder 401 com corpo vazio quando o cabeçalho não vem', async () => {
    const response = await POST(post('{}'));

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
    expect(execute).not.toHaveBeenCalled();
  });
});
