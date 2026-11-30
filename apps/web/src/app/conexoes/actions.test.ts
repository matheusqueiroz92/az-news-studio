import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { err, ok } from '@az-news/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSessionUser = vi.hoisted(() => vi.fn());
const cms = vi.hoisted(() => ({
  checkConnection: vi.fn(),
  createDraft: vi.fn(),
  trashPost: vi.fn(),
}));
const jobQueue = vi.hoisted(() => ({
  enqueue: vi.fn(),
}));
const audit = vi.hoisted(() => ({
  record: vi.fn(),
}));
const clock = vi.hoisted(() => ({
  now: vi.fn(),
}));

vi.mock('../../server/auth', () => ({
  getSessionUser,
}));

vi.mock('../../server/container', () => ({
  getContainer: () => ({ cms, jobQueue, audit, clock }),
}));

import { loadConnection, testConnection } from './actions';

const occurredAt = new Date('2026-11-29T18:00:00.000Z');
const admin = { id: 'admin-1', role: 'admin' as const };
const forbidden = 'Você não tem permissão para testar a conexão.';
const notSent = 'O teste não foi enviado.';
const sent =
  'O teste foi enviado. O rascunho de teste vai para a lixeira em seguida.';

const connected = {
  reachable: true,
  authenticated: true,
  bridgeVersion: '1.0.0',
  siteName: 'AZ News',
};

function requested(result: 'success' | 'failure') {
  return {
    actorId: admin.id,
    action: 'cms.test_connection.requested',
    channel: 'web',
    result,
    target: null,
    detail: result === 'failure' ? { code: 'enqueue_failed' } : null,
    occurredAt,
  };
}

describe('ações de conexões', () => {
  beforeEach(() => {
    getSessionUser.mockReset();
    cms.checkConnection.mockReset();
    cms.createDraft.mockReset();
    cms.trashPost.mockReset();
    jobQueue.enqueue.mockReset();
    audit.record.mockReset();
    clock.now.mockReset();
    getSessionUser.mockResolvedValue(admin);
    clock.now.mockReturnValue(occurredAt);
    audit.record.mockResolvedValue(ok(undefined));
    jobQueue.enqueue.mockResolvedValue(ok({ jobId: 'job-1' }));
    cms.checkConnection.mockResolvedValue(ok(connected));
  });

  it('deve recusar a ação quando a sessão não é admin', async () => {
    // null inclui admin inativo: o helper da T19 não devolve sessão.
    const sessions = [
      null,
      { id: 'editor-1', role: 'editor' },
      { id: 'sales-1', role: 'sales' },
    ];

    for (const session of sessions) {
      getSessionUser.mockResolvedValue(session);
      await expect(testConnection(undefined, new FormData())).resolves.toEqual({
        error: forbidden,
      });
      await expect(loadConnection()).resolves.toBeNull();
    }

    expect(getSessionUser).toHaveBeenCalled();
    expect(jobQueue.enqueue).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
    expect(cms.checkConnection).not.toHaveBeenCalled();
    expect(cms.createDraft).not.toHaveBeenCalled();
  });

  it('deve expor alcançável, autenticado, versão do bridge e nome do site a partir de checkConnection', async () => {
    await expect(loadConnection()).resolves.toEqual({
      reachable: 'Sim',
      authenticated: 'Sim',
      bridgeVersion: '1.0.0',
      siteName: 'AZ News',
      notice: null,
    });

    cms.checkConnection.mockResolvedValue(
      ok({ ...connected, bridgeVersion: null }),
    );
    await expect(loadConnection()).resolves.toMatchObject({
      reachable: 'Sim',
      authenticated: 'Sim',
      bridgeVersion: 'indisponível',
      siteName: 'AZ News',
      notice: null,
    });

    expect(cms.checkConnection).toHaveBeenCalledTimes(2);
    expect(cms.createDraft).not.toHaveBeenCalled();
  });

  it('deve mostrar fora do ar e senha incorreta em português, sem derrubar a leitura', async () => {
    cms.checkConnection.mockResolvedValue(err({ code: 'unreachable' }));
    const down = await loadConnection();
    expect(down).toEqual({
      reachable: 'Não',
      authenticated: '—',
      bridgeVersion: '—',
      siteName: '—',
      notice: 'O WordPress está fora do ar.',
    });
    expect(JSON.stringify(down)).not.toContain('unreachable');

    cms.checkConnection.mockResolvedValue(
      ok({
        reachable: true,
        authenticated: false,
        bridgeVersion: '1.0.0',
        siteName: 'AZ News',
      }),
    );
    const wrongPassword = await loadConnection();
    expect(wrongPassword).toEqual({
      reachable: 'Sim',
      authenticated: 'Não',
      bridgeVersion: '1.0.0',
      siteName: 'AZ News',
      notice: 'A senha do WordPress está incorreta.',
    });
    expect(JSON.stringify(wrongPassword)).not.toMatch(/401|unauthenticated/);

    cms.checkConnection.mockResolvedValue(err({ code: 'invalid_response' }));
    const unreadable = await loadConnection();
    expect(unreadable?.notice).toBe(
      'Não foi possível ler a conexão com o WordPress.',
    );
    expect(JSON.stringify(unreadable)).not.toContain('invalid_response');

    cms.checkConnection.mockRejectedValue(
      new Error('connect ECONNREFUSED 127.0.0.1:8080'),
    );
    const crashed = await loadConnection();
    expect(crashed?.notice).toBe(
      'Não foi possível ler a conexão com o WordPress.',
    );
    expect(JSON.stringify(crashed)).not.toContain('ECONNREFUSED');

    cms.checkConnection.mockResolvedValue(
      ok({
        reachable: false,
        authenticated: false,
        bridgeVersion: null,
        siteName: '',
      }),
    );
    const closed = await loadConnection();
    expect(closed?.reachable).toBe('Não');
    expect(closed?.notice).toBe('O WordPress está fora do ar.');
    expect(cms.createDraft).not.toHaveBeenCalled();
  });

  it('deve enfileirar TestCmsConnection na fila cms com o id do usuário', async () => {
    await expect(testConnection(undefined, new FormData())).resolves.toEqual({
      message: sent,
    });

    expect(jobQueue.enqueue).toHaveBeenCalledTimes(1);
    expect(jobQueue.enqueue.mock.calls[0]).toEqual([
      'cms',
      'TestCmsConnection',
      { requestedBy: 'admin-1' },
    ]);
    expect(cms.createDraft).not.toHaveBeenCalled();
    expect(cms.trashPost).not.toHaveBeenCalled();
  });

  it('deve gravar cms.test_connection.requested antes de confirmar o enfileiramento', async () => {
    const steps: string[] = [];
    audit.record.mockImplementation(async () => {
      steps.push('record');
      return ok(undefined);
    });
    jobQueue.enqueue.mockImplementation(async () => {
      steps.push('enqueue');
      return ok({ jobId: 'job-9' });
    });

    await expect(testConnection(undefined, new FormData())).resolves.toEqual({
      message: sent,
    });

    expect(steps).toEqual(['record', 'enqueue']);
    expect(audit.record).toHaveBeenCalledWith(requested('success'));

    audit.record.mockResolvedValue(err({ code: 'write_failed' }));
    jobQueue.enqueue.mockClear();
    await expect(testConnection(undefined, new FormData())).resolves.toEqual({
      error: 'Não foi possível registrar a ação. Tente de novo.',
    });
    expect(jobQueue.enqueue).not.toHaveBeenCalled();
  });

  it('deve gravar falha dessa ação quando a fila recusa, sem dizer que o teste foi executado', async () => {
    jobQueue.enqueue.mockResolvedValue(err({ code: 'enqueue_failed' }));

    const state = await testConnection(undefined, new FormData());

    expect(state).toEqual({ error: notSent });
    expect(state.error).not.toMatch(/execut/i);
    expect(state.error).not.toMatch(/enqueue_failed|Redis/i);
    expect(audit.record).toHaveBeenNthCalledWith(1, requested('success'));
    expect(audit.record).toHaveBeenNthCalledWith(2, requested('failure'));
    expect(cms.createDraft).not.toHaveBeenCalled();

    jobQueue.enqueue.mockRejectedValue(new Error('Redis connection refused'));
    audit.record.mockClear();
    const thrown = await testConnection(undefined, new FormData());
    expect(thrown).toEqual({ error: notSent });
    expect(JSON.stringify(thrown)).not.toContain('Redis');
    expect(audit.record).toHaveBeenCalledWith(requested('failure'));
  });

  it('deve executar um novo teste de conexão a cada clique, mesmo logo após um teste concluído', async () => {
    jobQueue.enqueue
      .mockResolvedValueOnce(ok({ jobId: 'job-1' }))
      .mockResolvedValueOnce(ok({ jobId: 'job-2' }));

    await expect(testConnection(undefined, new FormData())).resolves.toEqual({
      message: sent,
    });
    await expect(testConnection(undefined, new FormData())).resolves.toEqual({
      message: sent,
    });

    expect(jobQueue.enqueue).toHaveBeenCalledTimes(2);
    expect(jobQueue.enqueue.mock.calls[0]).toEqual([
      'cms',
      'TestCmsConnection',
      { requestedBy: 'admin-1' },
    ]);
    expect(jobQueue.enqueue.mock.calls[1]).toEqual([
      'cms',
      'TestCmsConnection',
      { requestedBy: 'admin-1' },
    ]);
    expect(cms.createDraft).not.toHaveBeenCalled();
  });

  it('não chama createDraft no processo do Next', () => {
    const folder = dirname(fileURLToPath(import.meta.url));
    const source = ['page.tsx', 'actions.ts', 'connection-form.tsx']
      .map((name) => readFileSync(join(folder, name), 'utf8'))
      .join('\n');

    expect(source).not.toContain('createDraft');
    expect(source).not.toContain('new TestCmsConnection');
  });
});
