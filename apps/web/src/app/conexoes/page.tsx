import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app-shell';
import { BrandTag } from '@/components/brand-tag';
import { StatusBadge } from '@/components/status-badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { getSessionUser } from '@/server/auth';
import { loadConnection, testConnection } from './actions';
import { ConnectionForm } from './connection-form';

const fields = [
  ['Alcançável', 'reachable'],
  ['Autenticado', 'authenticated'],
  ['Versão do AZ Bridge', 'bridgeVersion'],
  ['Nome do site', 'siteName'],
] as const;

export default async function ConnectionsPage() {
  const session = await getSessionUser();
  if (session === null) redirect('/login');
  if (session.role !== 'admin') redirect('/');

  const connection = await loadConnection();
  if (connection === null) redirect('/');

  return (
    <AppShell title="Conexões">
      <Card>
        <CardHeader>
          <h2>
            <BrandTag>WordPress</BrandTag>
          </h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {connection.notice !== null ? (
            <p role="status">{connection.notice}</p>
          ) : null}
          <dl className="flex flex-col gap-3">
            {fields.map(([label, key]) => (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <dt>{label}</dt>
                <dd>
                  {key === 'reachable' || key === 'authenticated' ? (
                    <StatusBadge value={connection[key]} />
                  ) : (
                    connection[key]
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <ConnectionForm action={testConnection} />
        </CardContent>
      </Card>
    </AppShell>
  );
}
