import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
];

/** Só a presença do cookie. Papel e usuário ativo são lidos no helper de sessão. */
function isOpen(pathname: string): boolean {
  return (
    pathname === '/login' ||
    pathname.startsWith('/brand/') ||
    pathname === '/api/health' ||
    pathname === '/api/auth' ||
    pathname.startsWith('/api/auth/')
  );
}

export function proxy(request: NextRequest) {
  if (isOpen(request.nextUrl.pathname)) return NextResponse.next();
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (!hasSession) {
    const login = new URL('/login', request.url);
    if (request.nextUrl.searchParams.get('error') === 'INVALID_TOKEN') {
      login.searchParams.set('aviso', 'link');
    }
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/webhooks(?:/|$)|api/health(?:/|$)).*)',
  ],
};
