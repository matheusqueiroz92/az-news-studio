import { getContainer } from '../../../../server/container';

import { handleWordpressWebhook } from './handle-wordpress-webhook';

export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  const { env, logger, recordWordpressWebhook } = getContainer();
  const status = await handleWordpressWebhook(
    body,
    request.headers.get('x-az-signature'),
    {
      secret: env.WP_WEBHOOK_SECRET,
      recordWordpressWebhook,
      logger,
    },
  );

  return new Response(null, { status });
}
