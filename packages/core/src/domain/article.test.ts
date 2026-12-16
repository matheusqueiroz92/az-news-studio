import { describe, expect, it } from 'vitest';

import { FakeClock } from '../../test/fakes/fake-clock.js';
import { createArticle, transitionArticle } from './article.js';
import type {
  Article,
  ArticleEventType,
  ArticleStatus,
  FeaturedImage,
} from './article.js';

const ARTICLE_ID = 'article-1';
const BORN_AT = new Date('2026-11-25T21:18:00.000Z');
const PRIOR_UPDATE = new Date('2026-11-25T21:40:00.000Z');
const NEXT_TICK = new Date('2026-11-25T22:05:00.000Z');

const statuses = [
  'queued',
  'extracting',
  'extraction_failed',
  'rewriting',
  'rewrite_failed',
  'in_review',
  'approved',
  'publishing',
  'scheduled',
  'published',
  'publish_failed',
  'discarded',
] as const satisfies readonly ArticleStatus[];

const events = [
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
] as const satisfies readonly ArticleEventType[];

const legalTransitions: ReadonlyArray<
  readonly [ArticleStatus, ArticleEventType, ArticleStatus]
> = [
  ['queued', 'start_extraction', 'extracting'],
  ['queued', 'paste_text', 'rewriting'],
  ['extracting', 'complete_extraction', 'rewriting'],
  ['extracting', 'fail_extraction', 'extraction_failed'],
  ['extraction_failed', 'retry_extraction', 'extracting'],
  ['extraction_failed', 'paste_text', 'rewriting'],
  ['extraction_failed', 'discard', 'discarded'],
  ['rewriting', 'complete_rewrite', 'in_review'],
  ['rewriting', 'fail_rewrite', 'rewrite_failed'],
  ['rewrite_failed', 'retry_rewrite', 'rewriting'],
  ['rewrite_failed', 'discard', 'discarded'],
  ['in_review', 'request_new_version', 'rewriting'],
  ['in_review', 'approve', 'approved'],
  ['in_review', 'discard', 'discarded'],
  ['approved', 'start_publishing', 'publishing'],
  ['publishing', 'complete_publish', 'published'],
  ['publishing', 'schedule_publish', 'scheduled'],
  ['publishing', 'fail_publish', 'publish_failed'],
  ['publish_failed', 'retry_publish', 'publishing'],
  ['publish_failed', 'discard', 'discarded'],
  ['scheduled', 'confirm_published', 'published'],
];

const legalKeys = new Set(
  legalTransitions.map(([from, event]) => `${from}:${event}`),
);

const illegalTransitions = statuses.flatMap((from) =>
  events
    .filter((event) => !legalKeys.has(`${from}:${event}`))
    .map((event) => [from, event] as const),
);

const terminalStatuses = ['published', 'discarded'] as const;

function articleIn(status: ArticleStatus): Article {
  return {
    id: ARTICLE_ID,
    status,
    createdAt: new Date(BORN_AT),
    updatedAt: new Date(PRIOR_UPDATE),
    currentVersionId: null,
    approvedBy: null,
    approvedAt: null,
    publishAt: null,
    featuredImage: null,
  };
}

function expectIntact(article: Article, status: ArticleStatus): void {
  expect(article).toEqual({
    id: ARTICLE_ID,
    status,
    createdAt: new Date(BORN_AT),
    updatedAt: new Date(PRIOR_UPDATE),
    currentVersionId: null,
    approvedBy: null,
    approvedAt: null,
    publishAt: null,
    featuredImage: null,
  });
}

function expectLegal(
  from: ArticleStatus,
  event: ArticleEventType,
  to: ArticleStatus,
): void {
  const clock = new FakeClock(NEXT_TICK);
  const article = articleIn(from);

  const result = transitionArticle(article, { type: event }, clock);

  expect(clock.nowCount).toBe(1);
  expect(result).toEqual({
    ok: true,
    value: {
      id: ARTICLE_ID,
      status: to,
      createdAt: article.createdAt,
      updatedAt: NEXT_TICK,
      currentVersionId: null,
      approvedBy: null,
      approvedAt: null,
      publishAt: null,
      featuredImage: null,
    },
  });
  if (result.ok) {
    expect(result.value).not.toBe(article);
  }
  expectIntact(article, from);
}

function expectIllegal(from: ArticleStatus, event: ArticleEventType): void {
  const article = articleIn(from);

  const result = transitionArticle(
    article,
    { type: event },
    new FakeClock(NEXT_TICK),
  );

  expect(result).toEqual({
    ok: false,
    error: { code: 'illegal_transition', from, event },
  });
  expectIntact(article, from);
}

describe('createArticle', () => {
  it('deve nascer queued com createdAt e updatedAt iguais à leitura do relógio', () => {
    const clock = new FakeClock(BORN_AT);

    const article = createArticle(ARTICLE_ID, clock);

    expect(clock.nowCount).toBe(1);
    expect(article).toEqual({
      id: ARTICLE_ID,
      status: 'queued',
      createdAt: BORN_AT,
      updatedAt: BORN_AT,
      currentVersionId: null,
      approvedBy: null,
      approvedAt: null,
      publishAt: null,
      featuredImage: null,
    });
  });
});

describe('transitionArticle', () => {
  it.each(legalTransitions)(
    'deve seguir %s com %s para %s',
    (from, event, to) => {
      expectLegal(from, event, to);
    },
  );

  it.each(illegalTransitions)('deve recusar %s com %s', (from, event) => {
    expectIllegal(from, event);
  });

  it.each(terminalStatuses)('deve não ter saída a partir de %s', (status) => {
    const exits = legalTransitions.filter(([from]) => from === status);
    expect(exits).toEqual([]);

    for (const event of events) {
      expectIllegal(status, event);
    }
  });

  it('deve manter a matéria de entrada intacta depois de uma transição recusada e de uma aceita', () => {
    const article = articleIn('queued');

    const refused = transitionArticle(
      article,
      { type: 'discard' },
      new FakeClock(NEXT_TICK),
    );

    expect(refused).toEqual({
      ok: false,
      error: { code: 'illegal_transition', from: 'queued', event: 'discard' },
    });
    expectIntact(article, 'queued');

    const clock = new FakeClock(NEXT_TICK);
    const accepted = transitionArticle(
      article,
      { type: 'start_extraction' },
      clock,
    );

    expect(clock.nowCount).toBe(1);
    expect(accepted).toEqual({
      ok: true,
      value: {
        id: ARTICLE_ID,
        status: 'extracting',
        createdAt: article.createdAt,
        updatedAt: NEXT_TICK,
        currentVersionId: null,
        approvedBy: null,
        approvedAt: null,
        publishAt: null,
        featuredImage: null,
      },
    });
    if (accepted.ok) {
      expect(accepted.value).not.toBe(article);
    }
    expectIntact(article, 'queued');
  });

  it('deve preservar currentVersionId em transitionArticle', () => {
    const article: Article = {
      ...createArticle(ARTICLE_ID, new FakeClock(BORN_AT)),
      status: 'rewriting',
      currentVersionId: 'version-1',
      approvedBy: null,
      approvedAt: null,
      publishAt: null,
      featuredImage: null,
    };
    const before = structuredClone(article);
    const clock = new FakeClock(NEXT_TICK);

    const result = transitionArticle(
      article,
      { type: 'complete_rewrite' },
      clock,
    );

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        id: ARTICLE_ID,
        status: 'in_review',
        createdAt: article.createdAt,
        updatedAt: NEXT_TICK,
        currentVersionId: 'version-1',
        approvedBy: null,
        approvedAt: null,
        publishAt: null,
        featuredImage: null,
      },
    });
    if (result.ok) {
      expect(result.value).not.toBe(article);
      expect(result.value.currentVersionId).toBe(article.currentVersionId);
    }
    expect(article).toEqual(before);
  });

  it('deve preservar approvedBy, approvedAt, publishAt e featuredImage em transitionArticle', () => {
    const approvedAt = new Date('2026-11-25T21:50:00.000Z');
    const publishAt = new Date('2026-11-26T12:00:00.000Z');
    const featuredImage: FeaturedImage = {
      assetId: 'asset-1',
      origin: 'own',
      credit: 'Foto da redação',
    };
    const article: Article = {
      ...createArticle(ARTICLE_ID, new FakeClock(BORN_AT)),
      status: 'approved',
      currentVersionId: 'version-1',
      approvedBy: 'user-1',
      approvedAt,
      publishAt,
      featuredImage,
    };
    const before = structuredClone(article);
    const clock = new FakeClock(NEXT_TICK);

    const result = transitionArticle(
      article,
      { type: 'start_publishing' },
      clock,
    );

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        id: ARTICLE_ID,
        status: 'publishing',
        createdAt: article.createdAt,
        updatedAt: NEXT_TICK,
        currentVersionId: 'version-1',
        approvedBy: 'user-1',
        approvedAt,
        publishAt,
        featuredImage,
      },
    });
    if (result.ok) {
      expect(result.value).not.toBe(article);
      expect(result.value.approvedBy).toBe(article.approvedBy);
      expect(result.value.approvedAt).toBe(article.approvedAt);
      expect(result.value.publishAt).toBe(article.publishAt);
      expect(result.value.featuredImage).toBe(article.featuredImage);
    }
    expect(article).toEqual(before);
  });
});
