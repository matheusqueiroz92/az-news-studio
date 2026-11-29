'use server';

import {
  isErr,
  roles,
  type ManageUsersActor,
  type Result,
  type User,
} from '@az-news/core';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getSessionUser } from '../../server/auth';
import { getContainer } from '../../server/container';

const roleField = z.enum(roles);

const createFields = z.object({
  email: z.string().trim().pipe(z.email('Informe um e-mail válido.')),
  role: roleField,
});

const roleFields = z.object({
  userId: z.string().min(1),
  role: roleField,
});

const activeFields = z.object({
  userId: z.string().min(1),
  active: z.enum(['true', 'false']),
});

type UserActionState = {
  readonly error: string;
};

const invalidForm = 'Os dados enviados são inválidos.';
const unexpected = 'Não foi possível concluir a ação. Tente de novo.';

const messages = {
  forbidden: 'Você não tem permissão para gerenciar usuários.',
  invalid_email: 'Informe um e-mail válido.',
  invalid_role: 'Escolha um papel válido.',
  email_taken: 'Este e-mail já está cadastrado.',
  user_not_found: 'Usuário não encontrado.',
  last_admin: 'Não é possível rebaixar ou desativar o último administrador.',
  audit_write_failed: 'Não foi possível registrar a ação. Tente de novo.',
} as const;

type DomainCode = keyof typeof messages;

function isDomainCode(code: string): code is DomainCode {
  return Object.hasOwn(messages, code);
}

function domainMessage(code: string): string {
  return isDomainCode(code) ? messages[code] : unexpected;
}

function invalidFields(error: z.ZodError): string {
  if (error.issues.some((issue) => issue.path[0] === 'email')) {
    return messages.invalid_email;
  }
  const invalidRole = error.issues.some((issue) => issue.path[0] === 'role');
  return invalidRole ? messages.invalid_role : invalidForm;
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

/** Cada ação chama isto. A página não autoriza o POST. */
async function adminActor(): Promise<ManageUsersActor | UserActionState> {
  const session = await getSessionUser();
  if (session === null || session.role !== 'admin') {
    return { error: messages.forbidden };
  }
  return { userId: session.id, role: session.role };
}

function isDenied(
  actor: ManageUsersActor | UserActionState,
): actor is UserActionState {
  return 'error' in actor;
}

async function withAdmin(
  body: (actor: ManageUsersActor) => Promise<UserActionState | undefined>,
): Promise<UserActionState | undefined> {
  try {
    const actor = await adminActor();
    if (isDenied(actor)) return actor;
    return await body(actor);
  } catch {
    return { error: unexpected };
  }
}

async function settle(
  result: Result<User, { code: string }>,
): Promise<UserActionState | undefined> {
  if (isErr(result)) return { error: domainMessage(result.error.code) };
  revalidatePath('/usuarios');
  return undefined;
}

export async function createUser(
  _previous: UserActionState | undefined,
  formData: FormData,
): Promise<UserActionState | undefined> {
  return withAdmin(async (actor) => {
    const parsed = createFields.safeParse({
      email: text(formData, 'email'),
      role: text(formData, 'role'),
    });
    if (!parsed.success) return { error: invalidFields(parsed.error) };
    return settle(
      await getContainer().manageUsers.createUser({
        actor,
        email: parsed.data.email,
        role: parsed.data.role,
      }),
    );
  });
}

export async function changeUserRole(
  _previous: UserActionState | undefined,
  formData: FormData,
): Promise<UserActionState | undefined> {
  return withAdmin(async (actor) => {
    const parsed = roleFields.safeParse({
      userId: text(formData, 'userId'),
      role: text(formData, 'role'),
    });
    if (!parsed.success) return { error: invalidFields(parsed.error) };
    return settle(
      await getContainer().manageUsers.changeUserRole({
        actor,
        userId: parsed.data.userId,
        role: parsed.data.role,
      }),
    );
  });
}

export async function setUserActive(
  _previous: UserActionState | undefined,
  formData: FormData,
): Promise<UserActionState | undefined> {
  return withAdmin(async (actor) => {
    const parsed = activeFields.safeParse({
      userId: text(formData, 'userId'),
      active: text(formData, 'active'),
    });
    if (!parsed.success) return { error: invalidFields(parsed.error) };
    return settle(
      await getContainer().manageUsers.setUserActive({
        actor,
        userId: parsed.data.userId,
        active: parsed.data.active === 'true',
      }),
    );
  });
}
