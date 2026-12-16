import type { ClockPort } from '../ports/clock-port.js';
import { err, ok, type Result } from '../shared/result.js';

import { articleStatuses, type ArticleStatus } from './article-status.js';

export { articleStatuses };
export type { ArticleStatus };

/** Id opaco, como o User.id da Fase 0. Quem cria a matéria entrega o id. */
export type ArticleId = string;

/** Id opaco da versão. Quem cria a versão entrega o id. */
export type ArticleVersionId = string;

export const featuredImageOrigins = [
  'own',
  'official',
  'stock',
  'generated',
  'third_party',
] as const;

export type FeaturedImageOrigin = (typeof featuredImageOrigins)[number];

export type FeaturedImage = {
  readonly assetId: string;
  readonly origin: FeaturedImageOrigin;
  readonly credit: string | null;
};

/**
 * Matéria. approvedBy, approvedAt, publishAt e featuredImage nascem nulos.
 * A aprovação grava os três primeiros; a imagem só é lida na publicação.
 */
export type Article = {
  readonly id: ArticleId;
  readonly status: ArticleStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly currentVersionId: ArticleVersionId | null;
  readonly approvedBy: string | null;
  readonly approvedAt: Date | null;
  readonly publishAt: Date | null;
  readonly featuredImage: FeaturedImage | null;
};

/** Eventos explícitos. Nenhum dispara sozinho. Não há auto_approve. */
export const articleEventTypes = [
  'start_extraction',
  'complete_extraction',
  'fail_extraction',
  'retry_extraction',
  'paste_text',
  'complete_rewrite',
  'fail_rewrite',
  'retry_rewrite',
  'request_new_version',
  'approve',
  'start_publishing',
  'complete_publish',
  'schedule_publish',
  'fail_publish',
  'retry_publish',
  'confirm_published',
  'discard',
] as const;

export type ArticleEventType = (typeof articleEventTypes)[number];

/** Na T04 todo evento é só uma etiqueta, sem carga. */
export type ArticleEvent = {
  readonly type: ArticleEventType;
};

export const articleTransitionErrorCodes = ['illegal_transition'] as const;

export type ArticleTransitionErrorCode =
  (typeof articleTransitionErrorCodes)[number];

export type IllegalArticleTransitionError = {
  readonly code: 'illegal_transition';
  readonly from: ArticleStatus;
  readonly event: ArticleEventType;
};

export type ArticleTransitionError = IllegalArticleTransitionError;

/**
 * Única fonte da máquina. `published` e `discarded` não têm saída.
 * `transitionArticle` só consulta este objeto.
 */
const transitions: Record<
  ArticleStatus,
  Partial<Record<ArticleEventType, ArticleStatus>>
> = {
  queued: {
    start_extraction: 'extracting',
    paste_text: 'rewriting',
  },
  extracting: {
    complete_extraction: 'rewriting',
    fail_extraction: 'extraction_failed',
  },
  extraction_failed: {
    retry_extraction: 'extracting',
    paste_text: 'rewriting',
    discard: 'discarded',
  },
  rewriting: {
    complete_rewrite: 'in_review',
    fail_rewrite: 'rewrite_failed',
  },
  rewrite_failed: {
    retry_rewrite: 'rewriting',
    discard: 'discarded',
  },
  in_review: {
    request_new_version: 'rewriting',
    approve: 'approved',
    discard: 'discarded',
  },
  approved: {
    start_publishing: 'publishing',
  },
  publishing: {
    complete_publish: 'published',
    schedule_publish: 'scheduled',
    fail_publish: 'publish_failed',
  },
  scheduled: {
    confirm_published: 'published',
  },
  published: {},
  publish_failed: {
    retry_publish: 'publishing',
    discard: 'discarded',
  },
  discarded: {},
};

/** Nasce queued, com os quatro campos de publicação nulos. Uma leitura do relógio vale para as duas datas. */
export function createArticle(id: ArticleId, clock: ClockPort): Article {
  const now = clock.now();

  return {
    id,
    status: 'queued',
    createdAt: now,
    updatedAt: now,
    currentVersionId: null,
    approvedBy: null,
    approvedAt: null,
    publishAt: null,
    featuredImage: null,
  };
}

/**
 * Sucesso: objeto novo, mesmo id, mesmo createdAt, mesmo currentVersionId
 * e os quatro campos de publicação. Status de destino e updatedAt de uma
 * nova leitura de clock.now().
 * Fora da tabela: Err com illegal_transition. A matéria recebida permanece como entrou.
 */
export function transitionArticle(
  article: Article,
  event: ArticleEvent,
  clock: ClockPort,
): Result<Article, ArticleTransitionError> {
  const next = transitions[article.status][event.type];

  if (next === undefined) {
    return err({
      code: 'illegal_transition',
      from: article.status,
      event: event.type,
    });
  }

  return ok({
    id: article.id,
    status: next,
    createdAt: article.createdAt,
    updatedAt: clock.now(),
    currentVersionId: article.currentVersionId,
    approvedBy: article.approvedBy,
    approvedAt: article.approvedAt,
    publishAt: article.publishAt,
    featuredImage: article.featuredImage,
  });
}
