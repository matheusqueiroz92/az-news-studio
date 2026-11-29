import pino from 'pino';

export const LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'silent',
] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

/** JSON no stdout. O nível vem do ambiente, lido só no container. */
export function createLogger(options: { readonly level: LogLevel }) {
  return pino({ level: options.level });
}
