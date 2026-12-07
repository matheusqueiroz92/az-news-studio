import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Archivo, Inter } from 'next/font/google';

import { ThemeProvider } from '../components/theme-provider';
import { ThemeToggle } from '../components/theme-toggle';

import './globals.css';

const archivo = Archivo({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-archivo',
});

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'AZ News Studio',
};

export default function RootLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${archivo.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <ThemeProvider>
        <body>
          <ThemeToggle />
          {children}
        </body>
      </ThemeProvider>
    </html>
  );
}
