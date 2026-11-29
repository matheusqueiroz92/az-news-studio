import {
  canonicalEmail,
  isRole,
  type AuditEntry,
  type Role,
} from '@az-news/core';

export type MagicLinkUser = {
  readonly active: boolean;
};

export type MagicLinkUsers = {
  findByEmail(email: string): Promise<MagicLinkUser | null>;
};

/** E-mail canônico, cadastrado e ativo. Qualquer outro caso não recebe link. */
export async function authorizeMagicLink(
  email: string,
  users: MagicLinkUsers,
): Promise<boolean> {
  const canonical = canonicalEmail(email);
  if (canonical === null) return false;
  const user = await users.findByEmail(canonical);
  return user !== null && user.active;
}

export type SessionRecord = {
  readonly id: string;
  readonly role: string;
  readonly active: boolean;
};

export type SessionUser = {
  readonly id: string;
  readonly role: Role;
};

/** Papel e situação vêm da linha atual. Inativo ou ausente não está autenticado. */
export function sessionUserFromRecord(
  user: SessionRecord | null,
): SessionUser | null {
  if (user === null || !user.active || !isRole(user.role)) return null;
  return { id: user.id, role: user.role };
}

export function signInAuditEntry(
  userId: string,
  occurredAt: Date,
): AuditEntry {
  return {
    actorId: userId,
    action: 'auth.sign_in',
    channel: 'web',
    result: 'success',
    target: userId,
    detail: null,
    occurredAt,
  };
}
