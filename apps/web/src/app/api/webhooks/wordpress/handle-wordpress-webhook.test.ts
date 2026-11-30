import { createHmac } from 'node:crypto';

import {
  err,
  ok,
  RecordWordpressWebhook,
  type AuditEntry,
  type AuditLogPort,
} from '@az-news/core';
import { describe, expect, it } from 'vitest';

import {
  handleWordpressWebhook,
  type WordpressWebhookDependencies,
} from './handle-wordpress-webhook';

const SECRET = 'segredo-do-webhook';
const RECEIVED_AT = new Date('2026-11-26T13:26:00.000Z');
const MAX_BODY_BYTES = 64 * 1024;

const event = {
  event: 'post.published',
  postId: 42,
  url: 'https://homolog.aznews.com.br/obra-no-centro/',
  title: 'Prefeitura anuncia obra no centro',
  publishedAt: '2026-11-25T12:00:00+00:00',
} as const;

/** Espaços de propósito: JSON.parse + stringify mudaria estes bytes. */
const RAW_EVENT = `{ "event" : "post.published" , "postId" : ${event.postId} , "url" : "${event.url}" , "title" : "${event.title}" , "publishedAt" : "${event.publishedAt}" }`;

function sign(body: string): string {
  const hex = createHmac('sha256', SECRET).update(body).digest('hex');
  return `sha256=${hex}`;
}

function harness(failWrites = false) {
  const entries: AuditEntry[] = [];
  const logs: unknown[][] = [];
  const auditLog: AuditLogPort = {
    async record(entry) {
      entries.push(entry);
      if (failWrites) return err({ code: 'write_failed' });
      return ok(undefined);
    },
  };
  const dependencies: WordpressWebhookDependencies = {
    secret: SECRET,
    recordWordpressWebhook: new RecordWordpressWebhook(auditLog, {
      now: () => RECEIVED_AT,
    }),
    logger: {
      error(bindings, message) {
        logs.push([bindings, message]);
      },
    },
  };

  return { entries, logs, dependencies };
}

async function call(
  body: string,
  signatureHeader: string | null,
  failWrites = false,
) {
  const { entries, logs, dependencies } = harness(failWrites);
  const status = await handleWordpressWebhook(
    body,
    signatureHeader,
    dependencies,
  );
  return { status, entries, logs };
}

describe('handleWordpressWebhook', () => {
  it('deve responder 401 e não gravar quando a assinatura é inválida', async () => {
    const body = JSON.stringify(event);
    const result = await call(body, 'sha256=assinatura-invalida');

    expect(result.status).toBe(401);
    expect(result.entries).toEqual([]);
    expect(result.logs).toEqual([]);
  });

  it('deve responder 401 quando o cabeçalho não vem', async () => {
    const result = await call(JSON.stringify(event), null);

    expect(result.status).toBe(401);
    expect(result.entries).toEqual([]);
  });

  it('deve responder 400 quando a assinatura é válida e o JSON não bate com o schema', async () => {
    const mismatch = JSON.stringify({ ...event, event: 'post.updated' });
    const invalidJson = '{';

    const mismatched = await call(mismatch, sign(mismatch));
    const broken = await call(invalidJson, sign(invalidJson));

    expect(mismatched.status).toBe(400);
    expect(broken.status).toBe(400);
    expect(mismatched.entries).toEqual([]);
    expect(broken.entries).toEqual([]);
  });

  it('deve responder 204 e gravar o audit log quando assinatura e corpo são válidos', async () => {
    const body = JSON.stringify(event);
    const result = await call(body, sign(body));

    expect(result.status).toBe(204);
    expect(result.entries).toEqual([
      {
        actorId: null,
        action: 'webhook.post.published',
        channel: 'web',
        result: 'success',
        target: String(event.postId),
        detail: event,
        occurredAt: RECEIVED_AT,
      },
    ]);
  });

  it('deve assinar o corpo cru, sem JSON.parse seguido de novo stringify', async () => {
    const result = await call(RAW_EVENT, sign(RAW_EVENT));

    expect(JSON.stringify(JSON.parse(RAW_EVENT))).not.toBe(RAW_EVENT);
    expect(result.status).toBe(204);
    expect(result.entries).toEqual([
      expect.objectContaining({
        action: 'webhook.post.published',
        detail: event,
      }),
    ]);
  });

  it('deve responder 413 sem conferir a assinatura quando o corpo passa de 64 KB', async () => {
    const over = 'x'.repeat(MAX_BODY_BYTES + 1);
    const atLimit = 'y'.repeat(MAX_BODY_BYTES);

    const missingHeader = await call(over, null);
    const invalidSignature = await call(over, 'sha256=assinatura-invalida');
    const limit = await call(atLimit, null);

    expect(missingHeader.status).toBe(413);
    expect(invalidSignature.status).toBe(413);
    expect(missingHeader.entries).toEqual([]);
    expect(invalidSignature.entries).toEqual([]);
    expect(limit.status).toBe(401);
  });

  it('deve responder 500 quando a gravação no audit log falha, sem o corpo do evento no log', async () => {
    const body = JSON.stringify(event);
    const result = await call(body, sign(body), true);
    const serialized = JSON.stringify(result.logs);

    expect(result.status).toBe(500);
    expect(result.logs).toEqual([
      [
        { code: 'audit_write_failed' },
        'falha ao gravar o webhook no audit log',
      ],
    ]);
    expect(serialized).not.toContain(event.title);
    expect(serialized).not.toContain(event.url);
    expect(serialized).not.toContain(event.publishedAt);
    expect(serialized).not.toContain(body);
  });
});
