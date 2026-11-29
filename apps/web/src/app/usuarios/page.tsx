import { isErr, roles, type Role, type User } from '@az-news/core';
import { redirect } from 'next/navigation';

import { getSessionUser } from '../../server/auth';
import { getContainer } from '../../server/container';
import { changeUserRole, createUser, setUserActive } from './actions';
import { UserForm } from './user-form';

const roleLabel: Record<Role, string> = {
  admin: 'Administrador',
  editor: 'Editor',
  sales: 'Comercial',
};

function RoleField({
  id,
  defaultValue,
}: {
  readonly id: string;
  readonly defaultValue?: Role;
}) {
  return (
    <>
      <label htmlFor={id}>Papel</label>
      <select
        key={defaultValue ?? 'editor'}
        id={id}
        name="role"
        defaultValue={defaultValue ?? 'editor'}
        required
      >
        {roles.map((role) => (
          <option key={role} value={role}>
            {roleLabel[role]}
          </option>
        ))}
      </select>
    </>
  );
}

function UserRow({ user }: { readonly user: User }) {
  const nextActive = user.active ? 'false' : 'true';
  return (
    <tr>
      <td>{user.email}</td>
      <td>{user.name ?? '—'}</td>
      <td>{roleLabel[user.role]}</td>
      <td>{user.active ? 'Ativo' : 'Inativo'}</td>
      <td>
        <UserForm action={changeUserRole}>
          <input type="hidden" name="userId" value={user.id} />
          <RoleField id={`papel-${user.id}`} defaultValue={user.role} />
          <button type="submit">Trocar papel</button>
        </UserForm>
        <UserForm action={setUserActive}>
          <input type="hidden" name="userId" value={user.id} />
          <input type="hidden" name="active" value={nextActive} />
          <button type="submit">{user.active ? 'Desativar' : 'Ativar'}</button>
        </UserForm>
      </td>
    </tr>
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
    <main>
      <h1>Usuários</h1>
      <p>
        <a href="/">Início</a>
      </p>
      <h2>Cadastrar</h2>
      <p>
        O cadastro não envia e-mail. A pessoa entra pelo link mágico na tela de
        login.
      </p>
      <UserForm action={createUser}>
        <label htmlFor="novo-email">E-mail</label>
        <input
          id="novo-email"
          name="email"
          type="email"
          autoComplete="off"
          required
        />
        <RoleField id="novo-papel" />
        <button type="submit">Cadastrar</button>
      </UserForm>
      <h2>Equipe</h2>
      <table>
        <thead>
          <tr>
            <th>E-mail</th>
            <th>Nome</th>
            <th>Papel</th>
            <th>Situação</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {listed.value.map((user) => (
            <UserRow key={user.id} user={user} />
          ))}
        </tbody>
      </table>
    </main>
  );
}
