import 'server-only';

import { z } from 'zod';

import { LOG_LEVELS, createLogger } from './logger';

const envSchema = z.object({
  DATABASE_URL: z.string().nonempty(),
  REDIS_URL: z.string().nonempty(),
  BETTER_AUTH_SECRET: z.string().nonempty(),
  BETTER_AUTH_URL: z.string().nonempty(),
  EMAIL_SERVER: z.string().nonempty(),
  EMAIL_FROM: z.string().nonempty(),
  WP_BASE_URL: z.string().nonempty(),
  WP_USERNAME: z.string().nonempty(),
  WP_APP_PASSWORD: z.string().nonempty(),
  WP_WEBHOOK_SECRET: z.string().nonempty(),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
});

export type WebEnv = z.infer<typeof envSchema>;

/** Único leitor de ambiente. A mensagem cita o nome da variável, nunca o valor. */
export function readWebEnv(source: Record<string, string | undefined>): WebEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const names = [
      ...new Set(
        parsed.error.issues.map((issue) => String(issue.path[0] ?? 'ambiente')),
      ),
    ];
    throw new Error(
      `Configuração inválida. Variáveis ausentes ou inválidas: ${names.join(', ')}`,
    );
  }
  return parsed.data;
}

type WebContainer = {
  readonly env: WebEnv;
  readonly logger: ReturnType<typeof createLogger>;
};

let container: WebContainer | undefined;

/** Valida o ambiente na primeira chamada e reutiliza o resultado. */
export function getContainer(
  source: Record<string, string | undefined> = process.env,
): WebContainer {
  if (container !== undefined) return container;
  const env = readWebEnv(source);
  container = { env, logger: createLogger({ level: env.LOG_LEVEL }) };
  return container;
}
