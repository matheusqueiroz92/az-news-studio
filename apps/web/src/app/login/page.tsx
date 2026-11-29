import { LoginForm } from './login-form';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string; error?: string }>;
}) {
  const params = await searchParams;
  const linkExpired =
    params.aviso === 'link' || params.error === 'INVALID_TOKEN';

  return (
    <main>
      <h1>Entrar</h1>
      <LoginForm linkExpired={linkExpired} />
    </main>
  );
}
