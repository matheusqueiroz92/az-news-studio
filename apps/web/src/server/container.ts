import 'server-only';

import {
  BullmqQueue,
  CMS_QUEUE_NAME,
  PostgresAuditLog,
  PostgresUserRepository,
  WordPressRestCms,
} from '@az-news/adapters';
import {
  ManageUsers,
  RecordWordpressWebhook,
  type ClockPort,
} from '@az-news/core';
import * as schema from '@az-news/db';
import { Queue } from 'bullmq';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Redis } from 'ioredis';
import { Pool } from 'pg';
import { z } from 'zod';

import { createMailer } from './mailer';
import { LOG_LEVELS, createLogger } from './logger';

const envSchema = z.object({
  DATABASE_URL: z.string().nonempty(),
  REDIS_URL: z.string().nonempty(),
  BETTER_AUTH_SECRET: z.string().min(32),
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

function createContainer(source: Record<string, string | undefined>) {
  const env = readWebEnv(source);
  const logger = createLogger({ level: env.LOG_LEVEL });
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  pool.on('error', (error: Error) => {
    logger.error({ message: error.message }, 'erro no postgres');
  });
  const db = drizzle({ client: pool, schema });
  const users = new PostgresUserRepository(db);
  const audit = new PostgresAuditLog(db);
  const clock: ClockPort = { now: () => new Date() };
  const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  redis.on('error', (error: Error) => {
    logger.error({ message: error.message }, 'erro no redis');
  });
  const cmsQueue = new Queue(CMS_QUEUE_NAME, { connection: redis });
  cmsQueue.on('error', (error: Error) => {
    logger.error({ message: error.message }, 'erro na fila cms');
  });
  return {
    env,
    logger,
    db,
    users,
    audit,
    clock,
    cms: new WordPressRestCms({
      baseUrl: env.WP_BASE_URL,
      username: env.WP_USERNAME,
      appPassword: env.WP_APP_PASSWORD,
    }),
    jobQueue: new BullmqQueue({ [CMS_QUEUE_NAME]: cmsQueue }),
    manageUsers: new ManageUsers(users, audit, clock),
    recordWordpressWebhook: new RecordWordpressWebhook(audit, clock),
    mailer: createMailer({ url: env.EMAIL_SERVER, from: env.EMAIL_FROM }),
  };
}

export type WebContainer = ReturnType<typeof createContainer>;

let container: WebContainer | undefined;

/** Valida o ambiente na primeira chamada e reutiliza o resultado. */
export function getContainer(
  source: Record<string, string | undefined> = process.env,
): WebContainer {
  if (container !== undefined) return container;
  container = createContainer(source);
  return container;
}
