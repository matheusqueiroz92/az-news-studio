'use client';

import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';

import { Badge } from '@/components/ui/badge';

const toneClass = {
  sucesso: 'bg-[var(--sucesso-suave)] text-[var(--sucesso)]',
  alerta: 'bg-[var(--alerta-suave)] text-[var(--alerta)]',
  perigo: 'bg-[var(--perigo-suave)] text-[var(--perigo)]',
} as const;

const toneIcon = {
  sucesso: CircleCheck,
  alerta: TriangleAlert,
  perigo: CircleX,
} as const;

type StatusTone = keyof typeof toneClass;

function statusTone(value: string): StatusTone | null {
  if (value === 'Sim' || value === 'Ativo') return 'sucesso';
  if (value === 'Não') return 'perigo';
  if (value === '—' || value === 'indisponível' || value === 'Inativo') {
    return 'alerta';
  }
  return null;
}

export function StatusBadge({ value }: { readonly value: string }) {
  const tone = statusTone(value);
  if (tone === null) return value;
  const Icon = toneIcon[tone];
  return (
    <Badge className={toneClass[tone]}>
      <Icon aria-hidden="true" />
      {value}
    </Badge>
  );
}
