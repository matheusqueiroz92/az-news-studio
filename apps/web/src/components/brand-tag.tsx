import type { ReactNode } from 'react';

export function BrandLogo({ className }: { readonly className: string }) {
  return (
    <img src="/brand/az-news-logo.png" alt="AZ News" className={className} />
  );
}

export function BrandTag({ children }: { readonly children: ReactNode }) {
  return (
    <span
      className="inline-block bg-[var(--azul-az)] px-[var(--espaco-3)] py-[var(--espaco-1)] font-display text-xs font-extrabold tracking-[0.08em] text-[var(--sobre-marinho)] uppercase"
      style={{ transform: 'skewX(var(--inclinacao-etiqueta))' }}
    >
      <span
        className="inline-block"
        style={{ transform: 'skewX(calc(var(--inclinacao-etiqueta) * -1))' }}
      >
        {children}
      </span>
    </span>
  );
}
