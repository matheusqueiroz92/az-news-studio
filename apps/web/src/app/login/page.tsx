import { BrandLogo } from '@/components/brand-tag';
import { ThemeToggle } from '@/components/theme-toggle';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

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
    <main
      id="conteudo"
      tabIndex={-1}
      className="relative flex min-h-dvh items-center justify-center p-4"
    >
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader className="justify-items-center gap-3 text-center">
          <BrandLogo className="h-24 w-auto" />
          <h1 className="font-display text-2xl font-extrabold">Entrar</h1>
          <p className="text-sm text-muted-foreground">
            Digite seu e-mail para receber um link de acesso.
          </p>
        </CardHeader>
        <CardContent>
          <LoginForm linkExpired={linkExpired} />
        </CardContent>
      </Card>
    </main>
  );
}
