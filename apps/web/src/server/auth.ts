import 'server-only';

import { canonicalEmail, isErr } from '@az-news/core';
import {
  accounts,
  sessions,
  users as userTable,
  verifications,
} from '@az-news/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { magicLink } from 'better-auth/plugins';
import { headers } from 'next/headers';

import {
  authorizeMagicLink,
  sessionUserFromRecord,
  signInAuditEntry,
  type SessionUser,
} from './auth-policy';
import { getContainer } from './container';
import { MAGIC_LINK_TTL_MINUTES, magicLinkMessage } from './mailer';

const secureCookies = process.env.NODE_ENV === 'production';

function createAuth() {
  const { env, db, users, audit, mailer, logger } = getContainer();
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: [env.BETTER_AUTH_URL],
    // Sem `enabled: true` o Better Auth só limita em produção.
    rateLimit: {
      enabled: true,
      customRules: {
        '/sign-in/magic-link': { window: 60, max: 5 },
      },
    },
    advanced: {
      useSecureCookies: secureCookies,
      // Um endereço só. Lista no cabeçalho é ignorada; o Traefik sobrescreve o valor.
      ipAddress: {
        ipAddressHeaders: ['x-forwarded-for'],
      },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookies,
      },
    },
    database: drizzleAdapter(db, {
      provider: 'pg',
      usePlural: true,
      schema: {
        users: userTable,
        sessions,
        accounts,
        verifications,
      },
    }),
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: true,
          defaultValue: 'editor',
          input: false,
        },
        active: {
          type: 'boolean',
          required: true,
          defaultValue: true,
          input: false,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          async after(session) {
            const recorded = await audit.record(
              signInAuditEntry(session.userId, new Date()),
            );
            if (isErr(recorded)) {
              logger.error(
                { action: 'auth.sign_in' },
                'falha ao gravar auditoria de login',
              );
            }
          },
        },
      },
    },
    plugins: [
      magicLink({
        disableSignUp: true,
        expiresIn: MAGIC_LINK_TTL_MINUTES * 60,
        rateLimit: { window: 60, max: 5 },
        async sendMagicLink({ email, url }) {
          const to = canonicalEmail(email);
          if (to === null || !(await authorizeMagicLink(to, users))) return;
          await mailer.send({ to, ...magicLinkMessage(url) });
        },
      }),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;

let auth: Auth | undefined;

export function getAuth(): Auth {
  auth ??= createAuth();
  return auth;
}

/** Relê papel e situação no banco. Não usa o que estiver no cookie. */
export async function getSessionUser(): Promise<SessionUser | null> {
  // headers() antes do ambiente: o prerender do next build para aqui e não exige .env.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({
    headers: requestHeaders,
  });
  if (session === null) return null;
  const user = await getContainer().users.findById(session.user.id);
  return sessionUserFromRecord(user);
}
