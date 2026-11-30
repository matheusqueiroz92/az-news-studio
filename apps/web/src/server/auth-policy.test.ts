import { describe, expect, it } from 'vitest';

import {
  authorizeMagicLink,
  sessionUserFromRecord,
  signInAuditEntry,
} from './auth-policy';

const storedEmail = 'ada@aznews.com.br';

function usersReturning(active: boolean | null) {
  const seen: string[] = [];
  return {
    seen,
    async findByEmail(email: string) {
      seen.push(email);
      if (active === null || email !== storedEmail) return null;
      return { active };
    },
  };
}

describe('authorizeMagicLink', () => {
  it('deve autorizar o envio do link quando o e-mail existe e está ativo', async () => {
    const users = usersReturning(true);

    await expect(authorizeMagicLink(`  ${storedEmail}  `, users)).resolves.toBe(
      true,
    );
    expect(users.seen).toEqual([storedEmail]);
  });

  it('deve autorizar quando a caixa do e-mail difere da cadastrada', async () => {
    const users = usersReturning(true);

    await expect(
      authorizeMagicLink('Ada@AzNews.com.br', users),
    ).resolves.toBe(true);
    expect(users.seen).toEqual([storedEmail]);
  });

  it('deve recusar e-mail que não está cadastrado', async () => {
    const users = usersReturning(null);

    await expect(
      authorizeMagicLink('ninguem@aznews.com.br', users),
    ).resolves.toBe(false);
  });

  it('deve recusar usuário inativo', async () => {
    const users = usersReturning(false);

    await expect(authorizeMagicLink(storedEmail, users)).resolves.toBe(false);
  });
});

describe('sessão', () => {
  it('deve negar acesso quando o usuário da sessão foi desativado depois do login', () => {
    const signedIn = { id: 'user-1', role: 'admin', active: true };

    expect(sessionUserFromRecord(signedIn)).toEqual({
      id: 'user-1',
      role: 'admin',
    });
    expect(sessionUserFromRecord({ ...signedIn, active: false })).toBeNull();
    expect(sessionUserFromRecord(null)).toBeNull();
  });

  it('deve montar a linha auth.sign_in com o id do usuário e channel web quando a sessão é criada', () => {
    const occurredAt = new Date('2026-11-28T15:00:00.000Z');

    expect(signInAuditEntry('user-1', occurredAt)).toEqual({
      actorId: 'user-1',
      action: 'auth.sign_in',
      channel: 'web',
      result: 'success',
      target: 'user-1',
      detail: null,
      occurredAt,
    });
  });
});
