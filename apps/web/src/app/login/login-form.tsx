'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const REGISTERED =
  'Se o e-mail estiver cadastrado, você receberá um link de acesso';
const TOO_MANY =
  'Muitas tentativas seguidas. Espere um minuto e peça de novo.';
const LINK_USED = 'Este link expirou ou já foi usado. Peça um novo.';

export function LoginForm({ linkExpired }: { linkExpired: boolean }) {
  const [notice, setNotice] = useState<string | null>(
    linkExpired ? LINK_USED : null,
  );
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
    <div className="flex flex-col gap-4">
      <p role="status" aria-live="polite" className="text-sm">
        {notice}
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <Button type="submit" disabled={pending}>
          Receber link de acesso
        </Button>
      </form>
    </div>
  );
}
