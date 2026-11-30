'use server';

import {
  err,
  isErr,
  type AuditEntry,
  type AuditOutcome,
  type CmsConnectionStatus,
} from '@az-news/core';

import { getSessionUser } from '../../server/auth';
import { getContainer } from '../../server/container';

type ConnectionView = {
  readonly reachable: string;
  readonly authenticated: string;
  readonly bridgeVersion: string;
  readonly siteName: string;
  readonly notice: string | null;
};

type ConnectionActionState = {
  readonly error?: string;
  readonly message?: string;
};

const forbidden = 'Você não tem permissão para testar a conexão.';
const notSent = 'O teste não foi enviado.';
const sent =
  'O teste foi enviado. O rascunho de teste vai para a lixeira em seguida.';
const auditFailed = 'Não foi possível registrar a ação. Tente de novo.';
const down = 'O WordPress está fora do ar.';
const wrongPassword = 'A senha do WordPress está incorreta.';
const unreadable = 'Não foi possível ler a conexão com o WordPress.';
const blank = '—';

export async function loadConnection(): Promise<ConnectionView | null> {
  const session = await getSessionUser();
  if (session === null || session.role !== 'admin') return null;

  try {
    const checked = await getContainer().cms.checkConnection();
    if (isErr(checked)) return viewFromError(checked.error.code);
    return viewFromStatus(checked.value);
  } catch {
    return unreadableView();
  }
}

export async function testConnection(
  _previous: ConnectionActionState | undefined,
  _formData: FormData,
): Promise<ConnectionActionState> {
  try {
    const session = await getSessionUser();
    if (session === null || session.role !== 'admin') {
      return { error: forbidden };
    }

    const { audit, jobQueue, clock } = getContainer();
    const occurredAt = clock.now();
    // O pedido entra no audit log antes da fila. A falha, se a fila recusar, é outra linha.
    const recorded = await audit.record(
      requestedEntry(session.id, occurredAt, 'success'),
    );
    if (isErr(recorded)) return { error: auditFailed };

    const enqueued = await jobQueue
      .enqueue('cms', 'TestCmsConnection', { requestedBy: session.id })
      .catch(() => err({ code: 'enqueue_failed' }));
    if (isErr(enqueued)) {
      await audit.record(requestedEntry(session.id, occurredAt, 'failure'));
      return { error: notSent };
    }

    return { message: sent };
  } catch {
    return { error: notSent };
  }
}

function viewFromStatus(status: CmsConnectionStatus): ConnectionView {
  if (!status.reachable) {
    return {
      reachable: 'Não',
      authenticated: 'Não',
      bridgeVersion: status.bridgeVersion ?? blank,
      siteName: status.siteName || blank,
      notice: down,
    };
  }

  return {
    reachable: 'Sim',
    authenticated: status.authenticated ? 'Sim' : 'Não',
    bridgeVersion: status.bridgeVersion ?? 'indisponível',
    siteName: status.siteName || blank,
    notice: status.authenticated ? null : wrongPassword,
  };
}

function viewFromError(code: string): ConnectionView {
  if (code === 'unreachable') {
    return {
      reachable: 'Não',
      authenticated: blank,
      bridgeVersion: blank,
      siteName: blank,
      notice: down,
    };
  }
  return unreadableView();
}

function unreadableView(): ConnectionView {
  return {
    reachable: blank,
    authenticated: blank,
    bridgeVersion: blank,
    siteName: blank,
    notice: unreadable,
  };
}

function requestedEntry(
  actorId: string,
  occurredAt: Date,
  result: AuditOutcome,
): AuditEntry {
  return {
    actorId,
    action: 'cms.test_connection.requested',
    channel: 'web',
    result,
    target: null,
    detail: result === 'failure' ? { code: 'enqueue_failed' } : null,
    occurredAt,
  };
}
