'use client';

import { useState, type FormEvent } from 'react';

const REGISTERED =
  'Se o e-mail estiver cadastrado, você receberá um link de acesso';
const TOO_MANY =
  'Muitas tentativas seguidas. Espere um minuto e peça de novo.';
const LINK_USED = 'Este link expirou ou já foi usado. Peça um novo.';

export function LoginForm({ linkExpired }: { linkExpired: boolean }) {
  const [notice, setNotice] = useState(linkExpired ? LINK_USED : REGISTERED);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('email');
    const email = typeof value === 'string' ? value : '';
    setPending(true);
    try {
      const response = await fetch('/api/auth/sign-in/magic-link', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          callbackURL: '/',
          errorCallbackURL: '/login',
        }),
      });
      setNotice(response.status === 429 ? TOO_MANY : REGISTERED);
    } catch {
      setNotice(REGISTERED);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <p>{notice}</p>
      <form onSubmit={onSubmit}>
        <label htmlFor="email">E-mail</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <button type="submit" disabled={pending}>
          Receber link de acesso
        </button>
      </form>
    </>
  );
}
