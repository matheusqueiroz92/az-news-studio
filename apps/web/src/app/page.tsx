import { redirect } from 'next/navigation';

import { getSessionUser } from '../server/auth';
import { signOut } from './sair/actions';

export default async function HomePage() {
  const user = await getSessionUser();
  if (user === null) redirect('/login');

  return (
    <main>
      <h1>AZ News Studio</h1>
      <p>Painel interno da redação.</p>
      {user.role === 'admin' ? (
        <>
          <p>
            <a href="/usuarios">Usuários</a>
          </p>
          <p>
            <a href="/conexoes">Conexões</a>
          </p>
        </>
      ) : null}
      <form action={signOut}>
        <button type="submit">Sair</button>
      </form>
    </main>
  );
}
