import { verifyWordpressSignature } from '@az-news/adapters';
import { wordpressWebhookEventSchema } from '@az-news/contracts';
import { isErr, type RecordWordpressWebhook } from '@az-news/core';

/** RF-05: corpo acima disto responde 413, antes da assinatura. */
const MAX_WEBHOOK_BODY_BYTES = 64 * 1024;

export type WordpressWebhookDependencies = {
  readonly secret: string;
  readonly recordWordpressWebhook: Pick<RecordWordpressWebhook, 'execute'>;
  readonly logger: {
    error(
      bindings: { readonly code: 'audit_write_failed' },
      message: string,
    ): void;
  };
};

export async function handleWordpressWebhook(
  body: string,
  signatureHeader: string | null,
  dependencies: WordpressWebhookDependencies,
): Promise<number> {
  if (new TextEncoder().encode(body).byteLength > MAX_WEBHOOK_BODY_BYTES) {
    return 413;
  }

  const verified = verifyWordpressSignature(
    body,
    signatureHeader,
    dependencies.secret,
  );
  if (isErr(verified)) return 401;

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return 400;
  }

  const event = wordpressWebhookEventSchema.safeParse(parsed);
  if (!event.success) return 400;

  const recorded = await dependencies.recordWordpressWebhook.execute(
    event.data,
  );
  if (isErr(recorded)) {
    dependencies.logger.error(
      { code: 'audit_write_failed' },
      'falha ao gravar o webhook no audit log',
    );
    return 500;
  }

  return 204;
}
