import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { getSessionUser } from '@/server/auth';
import { getContainer } from '@/server/container';

import { ShellFrame } from './shell-frame';

export async function AppShell({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const session = await getSessionUser();
  if (session === null) redirect('/login');

  const profile = await getContainer().users.findById(session.id);
  const named = profile?.name?.trim();
  const label = named !== undefined && named !== '' ? named : (profile?.email ?? 'Conta');

  return (
    <ShellFrame title={title} label={label} role={session.role}>
      {children}
    </ShellFrame>
  );
}
