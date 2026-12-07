import { redirect } from 'next/navigation';

import { AppShell } from '../../components/app-shell';
import { BrandTag } from '../../components/brand-tag';
import { getSessionUser } from '../../server/auth';
import { loadConnection, testConnection } from './actions';
import { ConnectionForm } from './connection-form';

export default async function ConnectionsPage() {
  const session = await getSessionUser();
  if (session === null) redirect('/login');
  if (session.role !== 'admin') redirect('/');

  const connection = await loadConnection();
  if (connection === null) redirect('/');

  return (
    <AppShell title="Conexões">
      <div className="flex max-w-full flex-col gap-4">
        <h2>
          <BrandTag>WordPress</BrandTag>
        </h2>
        {connection.notice !== null ? (
          <p role="status">{connection.notice}</p>
        ) : null}
        <dl>
          <dt>Alcançável</dt>
          <dd>{connection.reachable}</dd>
          <dt>Autenticado</dt>
          <dd>{connection.authenticated}</dd>
          <dt>Versão do AZ Bridge</dt>
          <dd>{connection.bridgeVersion}</dd>
          <dt>Nome do site</dt>
          <dd>{connection.siteName}</dd>
        </dl>
        <ConnectionForm action={testConnection} />
      </div>
    </AppShell>
  );
}
