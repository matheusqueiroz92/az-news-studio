import { isErr, type User } from '@az-news/core';
import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app-shell';
import { BrandTag } from '@/components/brand-tag';
import { roleLabel } from '@/components/role-label';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getSessionUser } from '@/server/auth';
import { getContainer } from '@/server/container';
import { changeUserRole, createUser, setUserActive } from './actions';
import { RoleSelect, UserForm } from './user-form';

function UserRow({ user }: { readonly user: User }) {
  return (
    <TableRow>
      <TableCell>{user.email}</TableCell>
      <TableCell>{user.name ?? '—'}</TableCell>
      <TableCell>{roleLabel[user.role]}</TableCell>
      <TableCell>
        <StatusBadge value={user.active ? 'Ativo' : 'Inativo'} />
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="flex flex-wrap items-end gap-2">
          <UserForm
            action={changeUserRole}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="userId" value={user.id} />
            <RoleSelect
              id={`papel-${user.id}`}
              defaultValue={user.role}
              hiddenLabel
            />
            <Button type="submit" variant="outline">
              Trocar papel
            </Button>
          </UserForm>
          <UserForm action={setUserActive}>
            <input type="hidden" name="userId" value={user.id} />
            <input
              type="hidden"
              name="active"
              value={user.active ? 'false' : 'true'}
            />
            <Button
              type="submit"
              variant={user.active ? 'destructive' : 'default'}
            >
              {user.active ? 'Desativar' : 'Ativar'}
            </Button>
          </UserForm>
        </div>
      </TableCell>
    </TableRow>
  );
}

export default async function UsersPage() {
  const session = await getSessionUser();
  if (session === null) redirect('/login');
  if (session.role !== 'admin') redirect('/');

  const listed = await getContainer().manageUsers.listUsers({
    actor: { userId: session.id, role: session.role },
  });
  if (isErr(listed)) redirect('/');

  return (
    <AppShell title="Usuários">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <h2>
              <BrandTag>Cadastrar</BrandTag>
            </h2>
            <p>
              O cadastro não envia e-mail. A pessoa entra pelo link mágico na
              tela de login.
            </p>
          </CardHeader>
          <CardContent>
            <UserForm
              action={createUser}
              className="flex max-w-sm flex-col gap-3"
            >
              <Label htmlFor="novo-email">E-mail</Label>
              <Input
                id="novo-email"
                name="email"
                type="email"
                autoComplete="off"
                required
              />
              <Label htmlFor="novo-papel">Papel</Label>
              <RoleSelect id="novo-papel" />
              <Button type="submit">Cadastrar</Button>
            </UserForm>
          </CardContent>
        </Card>
        <section className="flex flex-col gap-4">
          <h2>
            <BrandTag>Equipe</BrandTag>
          </h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>E-mail</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Papel</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listed.value.map((user) => (
                <UserRow key={user.id} user={user} />
              ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </AppShell>
  );
}
