import type { RewriteOutput } from '@az-news/contracts';

import type { ClockPort } from '../ports/clock-port.js';
import { err, ok, type Result } from '../shared/result.js';
import {
  transitionArticle,
  type Article,
  type ArticleStatus,
  type ArticleTransitionError,
  type FeaturedImage,
} from './article.js';
import type { NoCurrentError } from './article-version.js';

export const featuredImageErrorCodes = [
  'featured_image_third_party',
  'featured_image_credit_missing',
] as const;

export type FeaturedImageErrorCode =
  (typeof featuredImageErrorCodes)[number];

export type FeaturedImageThirdPartyError = {
  readonly code: 'featured_image_third_party';
  readonly origin: 'third_party';
};

export type FeaturedImageCreditMissingError = {
  readonly code: 'featured_image_credit_missing';
  readonly origin: 'official';
};

export type FeaturedImageError =
  | FeaturedImageThirdPartyError
  | FeaturedImageCreditMissingError;

export const exclusiveCreditErrorCodes = ['exclusive_credit_missing'] as const;

export type ExclusiveCreditError = {
  readonly code: 'exclusive_credit_missing';
  readonly originType: 'exclusive_report' | 'exclusive_interview';
};

export const fonteLineErrorCodes = ['fonte_line'] as const;

export type FonteLineError = {
  readonly code: 'fonte_line';
  readonly lineNumber: number;
  readonly line: string;
};

export const invalidPublishAtErrorCodes = ['invalid_publish_at'] as const;

export type InvalidPublishAtError = {
  readonly code: 'invalid_publish_at';
};

export const publishGuardErrorCodes = [
  'not_approved',
  'no_current',
  'invalid_publish_at',
  'featured_image_third_party',
  'featured_image_credit_missing',
  'exclusive_credit_missing',
  'fonte_line',
] as const;

export type NotApprovedError = {
  readonly code: 'not_approved';
  readonly status: ArticleStatus;
};

export type PublishGuardError =
  | NotApprovedError
  | NoCurrentError
  | InvalidPublishAtError
  | FeaturedImageError
  | ExclusiveCreditError
  | FonteLineError
  | ArticleTransitionError;

export type CmsPublishStatus =
  | { readonly status: 'publish' }
  | { readonly status: 'future'; readonly date: Date };

export type PublicationStart = {
  readonly article: Article;
  readonly cms: CmsPublishStatus;
};

export type GuardPublicationInput = {
  readonly article: Article;
  readonly origin: RewriteOutput['origin'];
  readonly bodyMarkdown: string;
  readonly clock: ClockPort;
};

const FONTE_LINE = /^fonte:/i;

/**
 * Uma passagem, nesta ordem: recuo, citação, lista, título, ênfase.
 * Cerca de código não é exceção: a linha de dentro passa pelo mesmo filtro.
 */
function withoutPublishMarkers(line: string): string {
  return line
    .replace(/^[ \t]+/, '')
    .replace(/^(?:>[ \t]*)+/, '')
    .replace(/^(?:[-*+]|\d+\.)[ \t]+/, '')
    .replace(/^#{1,6}[ \t]?/, '')
    .replace(/^(?:\*\*|__|\*|_)/, '');
}

export function checkFeaturedImage(
  image: FeaturedImage | null,
): Result<void, FeaturedImageError> {
  if (image === null) {
    return ok(undefined);
  }

  if (image.origin === 'third_party') {
    return err({
      code: 'featured_image_third_party',
      origin: 'third_party',
    });
  }

  if (
    image.origin === 'official' &&
    (image.credit === null || image.credit.trim() === '')
  ) {
    return err({
      code: 'featured_image_credit_missing',
      origin: 'official',
    });
  }

  return ok(undefined);
}

export function checkExclusiveCredit(
  origin: RewriteOutput['origin'],
  bodyMarkdown: string,
): Result<void, ExclusiveCreditError> {
  if (
    origin.type !== 'exclusive_report' &&
    origin.type !== 'exclusive_interview'
  ) {
    return ok(undefined);
  }

  const credit = origin.inTextCredit;
  const trimmedCredit = credit === null ? '' : credit.trim();
  const creditInBody =
    trimmedCredit !== '' && bodyMarkdown.includes(trimmedCredit);
  const omissionNoted = origin.omittedExclusiveInfo.some(
    (item) => item.trim() !== '',
  );

  if (creditInBody || omissionNoted) {
    return ok(undefined);
  }

  return err({
    code: 'exclusive_credit_missing',
    originType: origin.type,
  });
}

export function checkNoFonteLine(
  bodyMarkdown: string,
): Result<void, FonteLineError> {
  const lines = bodyMarkdown.split('\n');

  for (const [index, raw] of lines.entries()) {
    const line = raw.replace(/\r$/, '');
    if (FONTE_LINE.test(withoutPublishMarkers(line))) {
      return err({
        code: 'fonte_line',
        lineNumber: index + 1,
        line,
      });
    }
  }

  return ok(undefined);
}

export function resolveCmsPublishStatus(
  publishAt: Date | null,
  now: Date,
): CmsPublishStatus {
  if (publishAt !== null && publishAt.getTime() > now.getTime()) {
    return { status: 'future', date: publishAt };
  }

  return { status: 'publish' };
}

function invalidPublishAt(publishAt: Date | null): boolean {
  return publishAt !== null && Number.isNaN(publishAt.getTime());
}

export function guardPublication(
  input: GuardPublicationInput,
): Result<PublicationStart, PublishGuardError> {
  if (input.article.status !== 'approved') {
    return err({ code: 'not_approved', status: input.article.status });
  }

  if (input.article.currentVersionId === null) {
    return err({ code: 'no_current' });
  }

  if (invalidPublishAt(input.article.publishAt)) {
    return err({ code: 'invalid_publish_at' });
  }

  const image = checkFeaturedImage(input.article.featuredImage);
  if (!image.ok) {
    return image;
  }

  const credit = checkExclusiveCredit(input.origin, input.bodyMarkdown);
  if (!credit.ok) {
    return credit;
  }

  const fonte = checkNoFonteLine(input.bodyMarkdown);
  if (!fonte.ok) {
    return fonte;
  }

  const transitioned = transitionArticle(
    input.article,
    { type: 'start_publishing' },
    input.clock,
  );
  if (!transitioned.ok) {
    return transitioned;
  }

  return ok({
    article: transitioned.value,
    cms: resolveCmsPublishStatus(
      transitioned.value.publishAt,
      transitioned.value.updatedAt,
    ),
  });
}
