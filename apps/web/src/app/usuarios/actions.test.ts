import { err, ok, type User } from '@az-news/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSessionUser = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());
const manageUsers = vi.hoisted(() => ({
  createUser: vi.fn(),
  changeUserRole: vi.fn(),
  setUserActive: vi.fn(),
}));

vi.mock('../../server/auth', () => ({
  getSessionUser,
}));

vi.mock('../../server/container', () => ({
  getContainer: () => ({ manageUsers }),
}));

vi.mock('next/cache', () => ({
  revalidatePath,
}));

import { changeUserRole, createUser, setUserActive } from './actions';

const admin = { id: 'admin-1', role: 'admin' as const };

const saved: User = {
  id: 'user-2',
  email: 'ada@aznews.com.br',
  name: null,
  role: 'editor',
  active: true,
};

const domainErrors = [
  ['forbidden', 'Você não tem permissão para gerenciar usuários.'],
  ['invalid_email', 'Informe um e-mail válido.'],
  ['invalid_role', 'Escolha um papel válido.'],
  ['email_taken', 'Este e-mail já está cadastrado.'],
  ['user_not_found', 'Usuário não encontrado.'],
  [
    'last_admin',
    'Não é possível rebaixar ou desativar o último administrador.',
  ],
  ['audit_write_failed', 'Não foi possível registrar a ação. Tente de novo.'],
] as const;

function createForm(): FormData {
  const form = new FormData();
  form.set('email', '  Ada@AzNews.com.br  ');
  form.set('role', 'editor');
  form.set('userId', 'intruso');
  return form;
}

function roleForm(): FormData {
  const form = new FormData();
  form.set('userId', 'user-2');
  form.set('role', 'sales');
  form.set('email', 'outro@aznews.com.br');
  return form;
}

function activeForm(active: 'true' | 'false'): FormData {
  const form = new FormData();
  form.set('userId', 'user-2');
  form.set('active', active);
  form.set('role', 'admin');
  return form;
}

describe('ações de usuários', () => {
  beforeEach(() => {
    getSessionUser.mockReset();
    revalidatePath.mockReset();
    manageUsers.createUser.mockReset();
    manageUsers.changeUserRole.mockReset();
    manageUsers.setUserActive.mockReset();
    getSessionUser.mockResolvedValue(admin);
    manageUsers.createUser.mockResolvedValue(ok(saved));
    manageUsers.changeUserRole.mockResolvedValue(ok(saved));
    manageUsers.setUserActive.mockResolvedValue(ok(saved));
  });

  it('deve recusar a ação quando a sessão não é admin', async () => {
    const sessions = [
      null,
      { id: 'editor-1', role: 'editor' },
      { id: 'sales-1', role: 'sales' },
    ];

    for (const session of sessions) {
      getSessionUser.mockResolvedValue(session);
      const form = createForm();
      const denied = { error: domainErrors[0][1] };

      await expect(createUser(undefined, form)).resolves.toEqual(denied);
      await expect(changeUserRole(undefined, roleForm())).resolves.toEqual(
        denied,
      );
      await expect(
        setUserActive(undefined, activeForm('false')),
      ).resolves.toEqual(denied);
    }

    expect(getSessionUser).toHaveBeenCalled();
    expect(manageUsers.createUser).not.toHaveBeenCalled();
    expect(manageUsers.changeUserRole).not.toHaveBeenCalled();
    expect(manageUsers.setUserActive).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('deve chamar createUser com o autor da sessão', async () => {
    await expect(createUser(undefined, createForm())).resolves.toBeUndefined();

    expect(manageUsers.createUser).toHaveBeenCalledWith({
      actor: { userId: 'admin-1', role: 'admin' },
      email: 'Ada@AzNews.com.br',
      role: 'editor',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/usuarios');
  });

  it('deve chamar changeUserRole e setUserActive', async () => {
    await expect(
      changeUserRole(undefined, roleForm()),
    ).resolves.toBeUndefined();
    await expect(
      setUserActive(undefined, activeForm('false')),
    ).resolves.toBeUndefined();

    expect(manageUsers.changeUserRole).toHaveBeenCalledWith({
      actor: { userId: 'admin-1', role: 'admin' },
      userId: 'user-2',
      role: 'sales',
    });
    expect(manageUsers.setUserActive).toHaveBeenCalledWith({
      actor: { userId: 'admin-1', role: 'admin' },
      userId: 'user-2',
      active: false,
    });
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it('deve recusar o cadastro com e-mail inválido sem chamar createUser', async () => {
    const form = new FormData();
    form.set('email', 'nao-e-email');
    form.set('role', 'editor');

    await expect(createUser(undefined, form)).resolves.toEqual({
      error: 'Informe um e-mail válido.',
    });
    expect(manageUsers.createUser).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('deve mostrar o erro de domínio em português quando o caso de uso recusa', async () => {
    manageUsers.createUser.mockResolvedValue(err({ code: 'email_taken' }));
    await expect(createUser(undefined, createForm())).resolves.toEqual({
      error: 'Este e-mail já está cadastrado.',
    });

    manageUsers.setUserActive.mockResolvedValue(err({ code: 'last_admin' }));
    await expect(
      setUserActive(undefined, activeForm('false')),
    ).resolves.toEqual({
      error: 'Não é possível rebaixar ou desativar o último administrador.',
    });

    for (const [code, message] of domainErrors) {
      const error =
        code === 'audit_write_failed'
          ? { code, action: 'user.create' as const, userId: 'user-9' }
          : { code };
      manageUsers.changeUserRole.mockResolvedValue(err(error));
      const state = await changeUserRole(undefined, roleForm());
      expect(state).toEqual({ error: message });
      expect(state?.error).not.toContain('user-9');
      expect(state?.error).not.toContain('user.create');
    }

    manageUsers.createUser.mockRejectedValue(
      new Error('connect ECONNREFUSED 127.0.0.1:5432'),
    );
    const unexpected = await createUser(undefined, createForm());
    expect(unexpected).toEqual({
      error: 'Não foi possível concluir a ação. Tente de novo.',
    });
    expect(unexpected?.error).not.toContain('ECONNREFUSED');

    const invalidRole = new FormData();
    invalidRole.set('email', 'ada@aznews.com.br');
    invalidRole.set('role', 'Admin');
    await expect(createUser(undefined, invalidRole)).resolves.toEqual({
      error: 'Escolha um papel válido.',
    });

    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
