'use client';

import { roles, type Role } from '@az-news/core';
import { useActionState, type ReactNode } from 'react';

import { roleLabel } from '@/components/role-label';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type UserActionState = {
  readonly error: string;
};

type UserAction = (
  previous: UserActionState | undefined,
  formData: FormData,
) => Promise<UserActionState | undefined>;

const roleItems = roles.map((role) => ({
  value: role,
  label: roleLabel[role],
}));

export function RoleSelect({
  id,
  defaultValue = 'editor',
  hiddenLabel = false,
}: {
  readonly id: string;
  readonly defaultValue?: Role;
  readonly hiddenLabel?: boolean;
}) {
  return (
    <>
      {hiddenLabel ? (
        <Label id={`${id}-rotulo`} htmlFor={id} className="sr-only">
          Papel
        </Label>
      ) : null}
      <Select
        key={defaultValue}
        name="role"
        defaultValue={defaultValue}
        items={roleItems}
      >
        <SelectTrigger
          id={id}
          aria-labelledby={hiddenLabel ? `${id}-rotulo ${id}` : undefined}
          className="w-40"
        >
            <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {roleItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

export function UserForm({
  action,
  children,
  className,
}: {
  readonly action: UserAction;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error !== undefined ? <p role="alert">{state.error}</p> : null}
    </form>
  );
}
