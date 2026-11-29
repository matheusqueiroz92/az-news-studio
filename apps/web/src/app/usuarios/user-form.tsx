'use client';

import { useActionState, type ReactNode } from 'react';

type UserActionState = {
  readonly error: string;
};

type UserAction = (
  previous: UserActionState | undefined,
  formData: FormData,
) => Promise<UserActionState | undefined>;

/** Formulário nativo. Sem JavaScript o Next ainda executa a action. */
export function UserForm({
  action,
  children,
}: {
  readonly action: UserAction;
  readonly children: ReactNode;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction}>
      {children}
      {state?.error !== undefined ? <p role="alert">{state.error}</p> : null}
    </form>
  );
}
