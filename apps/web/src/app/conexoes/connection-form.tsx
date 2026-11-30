'use client';

import { useActionState } from 'react';

type ConnectionActionState = {
  readonly error?: string;
  readonly message?: string;
};

type ConnectionAction = (
  previous: ConnectionActionState | undefined,
  formData: FormData,
) => Promise<ConnectionActionState>;

/** Formulário nativo. Sem JavaScript o Next ainda executa a action. */
export function ConnectionForm({
  action,
}: {
  readonly action: ConnectionAction;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction}>
      <button type="submit">Testar conexão</button>
      {state?.error !== undefined ? <p role="alert">{state.error}</p> : null}
      {state?.message !== undefined ? (
        <p role="status">{state.message}</p>
      ) : null}
    </form>
  );
}
