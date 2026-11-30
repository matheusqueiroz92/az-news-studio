import { toNextJsHandler } from 'better-auth/next-js';

import { getAuth } from '../../../../server/auth';

// getAuth lê o ambiente. Adiar até o pedido deixa o next build sem .env.
export const { GET, POST } = toNextJsHandler((request) =>
  getAuth().handler(request),
);
