'use client';

import type { Role } from '@az-news/core';
import { Cable, House, Menu, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { signOut } from '@/app/sair/actions';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

import { BrandLogo } from './brand-tag';
import { roleLabel } from './role-label';
import { ThemeToggle } from './theme-toggle';

type NavItem = {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly admin?: boolean;
};

const NAV: readonly NavItem[] = [
  { href: '/', label: 'Início', icon: House },
  { href: '/usuarios', label: 'Usuários', icon: Users, admin: true },
  { href: '/conexoes', label: 'Conexões', icon: Cable, admin: true },
];

function current(href: string, pathname: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

function Sidebar({
  items,
  pathname,
  onNavigate,
}: {
  readonly items: readonly NavItem[];
  readonly pathname: string;
  readonly onNavigate: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <Link
        href="/"
        onClick={onNavigate}
        className="px-4 pt-5 pr-12 pb-4"
      >
        <BrandLogo className="h-12 w-auto" />
      </Link>
      <nav aria-label="Principal" className="flex flex-col gap-1 px-3 pb-4">
        {items.map((item) => {
          const active = current(item.href, pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={onNavigate}
              className={
                active
                  ? 'flex items-center gap-2 rounded-md bg-sidebar-accent px-3 py-2 text-sm font-medium text-sidebar-accent-foreground'
                  : 'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[var(--sobre-marinho-suave)] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              }
            >
              <Icon aria-hidden="true" className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function UserMenu({
  label,
  role,
}: {
  readonly label: string;
  readonly role: Role;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-8 max-w-32 items-center truncate rounded-lg border border-border bg-background px-2.5 text-sm sm:max-w-56">
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col items-start gap-0.5 font-normal">
            <span className="max-w-full truncate text-sm text-foreground">
              {label}
            </span>
            <span className="text-sm">{roleLabel[role]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="w-full justify-start">
            Sair
          </Button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ShellFrame({
  title,
  label,
  role,
  children,
}: {
  readonly title: string;
  readonly label: string;
  readonly role: Role;
  readonly children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((item) => item.admin !== true || role === 'admin');

  return (
    <div className="flex min-h-dvh min-w-0">
      <aside
        data-sidebar=""
        className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto md:block"
      >
        <Sidebar items={items} pathname={pathname} onNavigate={() => undefined} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-w-0 items-center gap-2 border-b px-3 py-2">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className="md:hidden"
              render={<Button type="button" variant="outline" size="icon" />}
            >
              <Menu aria-hidden="true" />
              <span className="sr-only">Abrir menu</span>
            </SheetTrigger>
            <SheetContent
              side="left"
              data-sidebar=""
              className="w-72 max-w-[85vw] border-0 bg-sidebar p-0 text-sidebar-foreground"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription>Navegação principal</SheetDescription>
              </SheetHeader>
              <Sidebar
                items={items}
                pathname={pathname}
                onNavigate={() => setOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <h1 className="min-w-0 flex-1 truncate text-2xl">{title}</h1>
          <ThemeToggle />
          <UserMenu label={label} role={role} />
        </header>
        <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 p-4">
          {children}
        </main>
      </div>
    </div>
  );
}
