import type { ReactNode } from 'react';

import { themeBootScript } from './theme';

export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      {children}
    </>
  );
}
