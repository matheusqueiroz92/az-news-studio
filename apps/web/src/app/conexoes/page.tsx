import { redirect } from 'next/navigation';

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
    <main>
      <h1>Conexões</h1>
      <p>
        <a href="/">Início</a>
      </p>
      <h2>WordPress</h2>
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
    </main>
  );
}
