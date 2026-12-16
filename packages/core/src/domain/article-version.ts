import type { ClockPort } from '../ports/clock-port.js';
import { err, ok, type Result } from '../shared/result.js';

import type {
  Article,
  ArticleId,
  ArticleStatus,
  ArticleVersionId,
} from './article.js';

export type { ArticleVersionId };

/** Id opaco de quem editou. Quem chama entrega o id; o formato não é validado aqui. */
export type UserId = string;

export const versionAuthors = ['ai', 'human'] as const;
export type VersionAuthor = (typeof versionAuthors)[number];

type ArticleVersionBase<TOutput> = {
  readonly id: ArticleVersionId;
  readonly articleId: ArticleId;
  readonly number: number;
  readonly output: TOutput;
};

export type ArticleVersion<TOutput> =
  | (ArticleVersionBase<TOutput> & {
      readonly author: 'ai';
      readonly createdBy: null;
    })
  | (ArticleVersionBase<TOutput> & {
      readonly author: 'human';
      readonly createdBy: UserId;
    });

export const versionHistoryErrorCodes = [
  'tied_current',
  'current_mismatch',
] as const;
export type VersionHistoryErrorCode =
  (typeof versionHistoryErrorCodes)[number];

export type TiedCurrentError = {
  readonly code: 'tied_current';
  readonly number: number;
  readonly versionIds: readonly ArticleVersionId[];
};

export type CurrentMismatchError = {
  readonly code: 'current_mismatch';
  readonly currentVersionId: ArticleVersionId | null;
  readonly latestVersionId: ArticleVersionId | null;
};

export type VersionHistoryError = TiedCurrentError | CurrentMismatchError;

export const editArticleVersionErrorCodes = [
  'not_in_review',
  'no_current',
  'not_current',
  'tied_current',
  'current_mismatch',
] as const;
export type EditArticleVersionErrorCode =
  (typeof editArticleVersionErrorCodes)[number];

export type NotInReviewError = {
  readonly code: 'not_in_review';
  readonly status: ArticleStatus;
};

export type NoCurrentError = {
  readonly code: 'no_current';
};

export type NotCurrentError = {
  readonly code: 'not_current';
  readonly currentVersionId: ArticleVersionId;
  readonly versionId: ArticleVersionId;
};

export type EditArticleVersionError =
  | NotInReviewError
  | NoCurrentError
  | NotCurrentError
  | VersionHistoryError;

export type AppendedArticleVersion<TOutput> = {
  readonly article: Article;
  readonly version: ArticleVersion<TOutput>;
};

export type AppendAiVersionInput<TOutput> = {
  readonly article: Article;
  readonly versions: readonly ArticleVersion<TOutput>[];
  readonly output: TOutput;
  readonly versionId: ArticleVersionId;
  readonly clock: ClockPort;
};

export type EditArticleVersionInput<TOutput> = {
  readonly article: Article;
  readonly versions: readonly ArticleVersion<TOutput>[];
  readonly current: ArticleVersion<TOutput>;
  readonly output: TOutput;
  readonly userId: UserId;
  readonly versionId: ArticleVersionId;
  readonly clock: ClockPort;
};

/**
 * A versão atual é a única desta matéria com o maior number.
 * Versão de outra matéria fica de fora. Empate nesse número é erro;
 * o ponteiro não desempata.
 */
export function resolveCurrentVersion<TOutput>(
  article: Article,
  versions: readonly ArticleVersion<TOutput>[],
): Result<ArticleVersion<TOutput> | null, VersionHistoryError> {
  const own = versions.filter((version) => version.articleId === article.id);
  let maxNumber: number | undefined;
  let tied: readonly ArticleVersion<TOutput>[] = [];

  for (const version of own) {
    if (maxNumber === undefined || version.number > maxNumber) {
      maxNumber = version.number;
      tied = [version];
      continue;
    }
    if (version.number === maxNumber) {
      tied = [...tied, version];
    }
  }

  if (maxNumber !== undefined && tied.length > 1) {
    return err({
      code: 'tied_current',
      number: maxNumber,
      versionIds: tied.map((version) => version.id),
    });
  }

  const latest = tied[0] ?? null;
  const latestId = latest === null ? null : latest.id;
  if (article.currentVersionId !== latestId) {
    return err({
      code: 'current_mismatch',
      currentVersionId: article.currentVersionId,
      latestVersionId: latestId,
    });
  }

  return ok(latest);
}

/** Acrescenta a versão da IA e move o ponteiro. O status da matéria permanece. */
export function appendAiVersion<TOutput>(
  input: AppendAiVersionInput<TOutput>,
): Result<AppendedArticleVersion<TOutput>, VersionHistoryError> {
  const resolved = resolveCurrentVersion(input.article, input.versions);
  if (!resolved.ok) {
    return resolved;
  }

  const number = resolved.value === null ? 1 : resolved.value.number + 1;

  return ok({
    article: {
      id: input.article.id,
      status: input.article.status,
      createdAt: input.article.createdAt,
      updatedAt: input.clock.now(),
      currentVersionId: input.versionId,
      approvedBy: input.article.approvedBy,
      approvedAt: input.article.approvedAt,
      publishAt: input.article.publishAt,
      featuredImage: input.article.featuredImage,
    },
    version: {
      id: input.versionId,
      articleId: input.article.id,
      number,
      author: 'ai',
      createdBy: null,
      output: input.output,
    },
  });
}

/**
 * Nova versão humana, com o output recebido na mesma referência.
 * Ordem: not_in_review, erro do histórico, no_current, not_current.
 */
export function editArticleVersion<TOutput>(
  input: EditArticleVersionInput<TOutput>,
): Result<AppendedArticleVersion<TOutput>, EditArticleVersionError> {
  if (input.article.status !== 'in_review') {
    return err({ code: 'not_in_review', status: input.article.status });
  }

  const resolved = resolveCurrentVersion(input.article, input.versions);
  if (!resolved.ok) {
    return resolved;
  }

  const current = resolved.value;
  if (current === null) {
    return err({ code: 'no_current' });
  }

  if (
    input.current.id !== current.id ||
    input.current.articleId !== input.article.id
  ) {
    return err({
      code: 'not_current',
      currentVersionId: current.id,
      versionId: input.current.id,
    });
  }

  return ok({
    article: {
      id: input.article.id,
      status: input.article.status,
      createdAt: input.article.createdAt,
      updatedAt: input.clock.now(),
      currentVersionId: input.versionId,
      approvedBy: input.article.approvedBy,
      approvedAt: input.article.approvedAt,
      publishAt: input.article.publishAt,
      featuredImage: input.article.featuredImage,
    },
    version: {
      id: input.versionId,
      articleId: input.article.id,
      number: current.number + 1,
      author: 'human',
      createdBy: input.userId,
      output: input.output,
    },
  });
}
