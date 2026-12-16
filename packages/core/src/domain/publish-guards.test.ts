import { describe, expect, it } from 'vitest';
import type { RewriteOutput } from '@az-news/contracts';

import { FakeClock } from '../../test/fakes/fake-clock.js';
import { articleStatuses } from './article.js';
import type { Article, ArticleStatus, FeaturedImage } from './article.js';
import {
  checkExclusiveCredit,
  checkFeaturedImage,
  checkNoFonteLine,
  guardPublication,
  resolveCmsPublishStatus,
} from './publish-guards.js';
import type {
  CmsPublishStatus,
  ExclusiveCreditError,
  FeaturedImageError,
  FonteLineError,
  PublishGuardError,
} from './publish-guards.js';

const ARTICLE_ID = 'article-1';
const VERSION_ID = 'version-1';

const BORN_AT = new Date('2026-11-25T21:18:00.000Z');
const PRIOR_UPDATE = new Date('2026-11-25T21:40:00.000Z');
const NEXT_TICK = new Date('2026-11-25T22:05:00.000Z');
const PAST = new Date('2026-11-25T20:00:00.000Z');
const FUTURE = new Date('2026-11-26T15:00:00.000Z');

const CLEAN_BODY = 'A prefeitura anunciou a obra sem linha de crédito no fim.';

const notApprovedStatuses: readonly ArticleStatus[] = articleStatuses.filter(
  (status) => status !== 'approved',
);

type ImageCase = {
  label: string;
  image: FeaturedImage | null;
  error: FeaturedImageError | null;
};

type ExclusiveOriginType = ExclusiveCreditError['originType'];

type ExactCreditCase = {
  originType: ExclusiveOriginType;
  credit: string;
  bodyMarkdown: string;
};

type FonteRefusal = {
  label: string;
  bodyMarkdown: string;
  lineNumber: number;
  line: string;
};

type FonteAcceptance = {
  label: string;
  bodyMarkdown: string;
};

const imageCases: readonly ImageCase[] = [
  {
    label: 'recusar third_party com crédito preenchido',
    image: {
      assetId: 'asset-third',
      origin: 'third_party',
      credit: 'Foto de agência',
    },
    error: { code: 'featured_image_third_party', origin: 'third_party' },
  },
  {
    label: 'aceitar imagem ausente',
    image: null,
    error: null,
  },
  {
    label: 'aceitar own com crédito nulo',
    image: { assetId: 'asset-own', origin: 'own', credit: null },
    error: null,
  },
  {
    label: 'aceitar own com crédito',
    image: {
      assetId: 'asset-own-credit',
      origin: 'own',
      credit: 'Foto da redação',
    },
    error: null,
  },
  {
    label: 'aceitar official com crédito',
    image: {
      assetId: 'asset-official',
      origin: 'official',
      credit: 'Ascom Prefeitura',
    },
    error: null,
  },
  {
    label: 'recusar official com crédito nulo',
    image: { assetId: 'asset-official-null', origin: 'official', credit: null },
    error: { code: 'featured_image_credit_missing', origin: 'official' },
  },
  {
    label: 'recusar official com crédito vazio',
    image: { assetId: 'asset-official-empty', origin: 'official', credit: '' },
    error: { code: 'featured_image_credit_missing', origin: 'official' },
  },
  {
    label: 'recusar official com crédito em branco',
    image: {
      assetId: 'asset-official-blank',
      origin: 'official',
      credit: '   ',
    },
    error: { code: 'featured_image_credit_missing', origin: 'official' },
  },
  {
    label: 'aceitar stock com crédito nulo',
    image: { assetId: 'asset-stock', origin: 'stock', credit: null },
    error: null,
  },
  {
    label: 'aceitar generated com crédito nulo',
    image: { assetId: 'asset-generated', origin: 'generated', credit: null },
    error: null,
  },
];

const exclusiveTypes: readonly ExclusiveOriginType[] = [
  'exclusive_report',
  'exclusive_interview',
];

const exactCreditCases: readonly ExactCreditCase[] = [
  {
    originType: 'exclusive_report',
    credit: 'segundo a prefeitura de Vitória',
    bodyMarkdown: 'O aviso, segundo a prefeitura de Vitória, saiu hoje.',
  },
  {
    originType: 'exclusive_interview',
    credit: 'em entrevista à redação',
    bodyMarkdown: 'A secretária falou em entrevista à redação sobre a obra.',
  },
];

type BlankOmissionCase = {
  omitted: readonly string[];
};

const blankOmissions: readonly BlankOmissionCase[] = [
  { omitted: [''] },
  { omitted: [' '] },
  { omitted: ['   '] },
];

const nonExclusiveTypes: readonly RewriteOutput['origin']['type'][] = [
  'wire',
  'official_release',
  'public_fact',
  'own',
];

const fonteRefusals: readonly FonteRefusal[] = [
  {
    label: 'Fonte:',
    bodyMarkdown: 'Fonte:',
    lineNumber: 1,
    line: 'Fonte:',
  },
  {
    label: 'fonte:',
    bodyMarkdown: 'fonte:',
    lineNumber: 1,
    line: 'fonte:',
  },
  {
    label: 'FONTE:',
    bodyMarkdown: 'FONTE:',
    lineNumber: 1,
    line: 'FONTE:',
  },
  {
    label: 'espaços antes',
    bodyMarkdown: '   Fonte:',
    lineNumber: 1,
    line: '   Fonte:',
  },
  {
    label: 'tab antes',
    bodyMarkdown: '\tFonte:',
    lineNumber: 1,
    line: '\tFonte:',
  },
  {
    label: 'negrito com dois asteriscos',
    bodyMarkdown: '**Fonte:**',
    lineNumber: 1,
    line: '**Fonte:**',
  },
  {
    label: 'negrito com sublinhado',
    bodyMarkdown: '__Fonte:__',
    lineNumber: 1,
    line: '__Fonte:__',
  },
  {
    label: 'ênfase com um asterisco',
    bodyMarkdown: '*Fonte:*',
    lineNumber: 1,
    line: '*Fonte:*',
  },
  {
    label: 'citação com espaço',
    bodyMarkdown: '> Fonte:',
    lineNumber: 1,
    line: '> Fonte:',
  },
  {
    label: 'citação sem espaço',
    bodyMarkdown: '>Fonte:',
    lineNumber: 1,
    line: '>Fonte:',
  },
  {
    label: 'lista com hífen',
    bodyMarkdown: '- Fonte:',
    lineNumber: 1,
    line: '- Fonte:',
  },
  {
    label: 'lista com asterisco',
    bodyMarkdown: '* Fonte:',
    lineNumber: 1,
    line: '* Fonte:',
  },
  {
    label: 'lista numerada',
    bodyMarkdown: '1. Fonte:',
    lineNumber: 1,
    line: '1. Fonte:',
  },
  {
    label: 'título',
    bodyMarkdown: '# Fonte:',
    lineNumber: 1,
    line: '# Fonte:',
  },
  {
    label: 'no meio do corpo',
    bodyMarkdown: [
      'Primeira linha segue sem crédito.',
      '',
      'Fonte: no meio do corpo',
      'Última linha também segue.',
    ].join('\n'),
    lineNumber: 3,
    line: 'Fonte: no meio do corpo',
  },
  {
    label: 'dentro de cerca de código',
    bodyMarkdown: [
      'Antes da cerca.',
      '```',
      'Fonte: dentro da cerca',
      '```',
    ].join('\n'),
    lineNumber: 3,
    line: 'Fonte: dentro da cerca',
  },
];

const fonteAcceptances: readonly FonteAcceptance[] = [
  {
    label: 'Fontes no meio do parágrafo',
    bodyMarkdown: 'Ontem, Fontes do governo informaram o corte.',
  },
  {
    label: 'Fontes: no início da linha',
    bodyMarkdown: 'Fontes:',
  },
  {
    label: 'Fonte com espaço antes dos dois-pontos',
    bodyMarkdown: 'Fonte :',
  },
  {
    label: 'Fonte sem dois-pontos',
    bodyMarkdown: 'Fonte',
  },
  {
    label: 'Fonte: no meio da linha',
    bodyMarkdown: 'A prefeitura citou Fonte: Metro1',
  },
  {
    label: 'corpo vazio',
    bodyMarkdown: '',
  },
];

function originOf(
  type: RewriteOutput['origin']['type'],
  inTextCredit: string | null,
  omittedExclusiveInfo: readonly string[],
): RewriteOutput['origin'] {
  return {
    type,
    realOutlet: null,
    inTextCredit,
    omittedExclusiveInfo: [...omittedExclusiveInfo],
  };
}

function articleReady(overrides: Partial<Article> = {}): Article {
  return {
    id: ARTICLE_ID,
    status: 'approved',
    createdAt: new Date(BORN_AT),
    updatedAt: new Date(PRIOR_UPDATE),
    currentVersionId: VERSION_ID,
    approvedBy: 'user-1',
    approvedAt: new Date(PRIOR_UPDATE),
    publishAt: null,
    featuredImage: null,
    ...overrides,
  };
}

function expectImage(
  image: FeaturedImage | null,
  error: FeaturedImageError | null,
): void {
  const before = structuredClone(image);
  const result = checkFeaturedImage(image);

  if (error === null) {
    expect(result).toEqual({ ok: true, value: undefined });
  } else {
    expect(result).toEqual({ ok: false, error });
  }
  expect(image).toEqual(before);
}

function expectCredit(
  origin: RewriteOutput['origin'],
  bodyMarkdown: string,
  error: ExclusiveCreditError | null,
): void {
  const beforeOrigin = structuredClone(origin);
  const beforeBody = structuredClone(bodyMarkdown);
  const omittedRef = origin.omittedExclusiveInfo;
  const result = checkExclusiveCredit(origin, bodyMarkdown);

  if (error === null) {
    expect(result).toEqual({ ok: true, value: undefined });
  } else {
    expect(result).toEqual({ ok: false, error });
  }
  expect(origin.omittedExclusiveInfo).toBe(omittedRef);
  expect(origin).toEqual(beforeOrigin);
  expect(bodyMarkdown).toEqual(beforeBody);
}

function expectFonteLine(
  bodyMarkdown: string,
  error: FonteLineError | null,
): void {
  const beforeBody = structuredClone(bodyMarkdown);
  const result = checkNoFonteLine(bodyMarkdown);

  if (error === null) {
    expect(result).toEqual({ ok: true, value: undefined });
  } else {
    expect(result).toEqual({ ok: false, error });
  }
  expect(bodyMarkdown).toEqual(beforeBody);
}

function expectPublicationRefused(
  article: Article,
  origin: RewriteOutput['origin'],
  bodyMarkdown: string,
  error: PublishGuardError,
): void {
  const clock = new FakeClock(NEXT_TICK);
  const beforeArticle = structuredClone(article);
  const beforeOrigin = structuredClone(origin);
  const beforeBody = structuredClone(bodyMarkdown);
  const omittedRef = origin.omittedExclusiveInfo;
  const publishAt = article.publishAt;
  const featuredImage = article.featuredImage;

  const result = guardPublication({
    article,
    origin,
    bodyMarkdown,
    clock,
  });

  expect(clock.nowCount).toBe(0);
  expect(result).toEqual({ ok: false, error });
  expect(article).toEqual(beforeArticle);
  expect(article.publishAt).toBe(publishAt);
  expect(article.featuredImage).toBe(featuredImage);
  expect(origin.omittedExclusiveInfo).toBe(omittedRef);
  expect(origin).toEqual(beforeOrigin);
  expect(bodyMarkdown).toEqual(beforeBody);
}

function expectPublicationStarted(
  article: Article,
  origin: RewriteOutput['origin'],
  bodyMarkdown: string,
  cms: CmsPublishStatus,
): void {
  const clock = new FakeClock(NEXT_TICK);
  const beforeArticle = structuredClone(article);
  const beforeOrigin = structuredClone(origin);
  const beforeBody = structuredClone(bodyMarkdown);
  const omittedRef = origin.omittedExclusiveInfo;

  const result = guardPublication({
    article,
    origin,
    bodyMarkdown,
    clock,
  });

  expect(clock.nowCount).toBe(1);
  expect(result).toEqual({
    ok: true,
    value: {
      article: {
        id: article.id,
        status: 'publishing',
        createdAt: article.createdAt,
        updatedAt: NEXT_TICK,
        currentVersionId: article.currentVersionId,
        approvedBy: article.approvedBy,
        approvedAt: article.approvedAt,
        publishAt: article.publishAt,
        featuredImage: article.featuredImage,
      },
      cms,
    },
  });
  if (result.ok) {
    expect(result.value.article).not.toBe(article);
    expect(result.value.article.approvedBy).toBe(article.approvedBy);
    expect(result.value.article.approvedAt).toBe(article.approvedAt);
    expect(result.value.article.publishAt).toBe(article.publishAt);
    expect(result.value.article.featuredImage).toBe(article.featuredImage);
    expect(result.value.article.createdAt).toBe(article.createdAt);
    expect(
      resolveCmsPublishStatus(
        article.publishAt,
        result.value.article.updatedAt,
      ),
    ).toEqual(result.value.cms);
    if (result.value.cms.status === 'future') {
      expect(result.value.cms.date).toBe(article.publishAt);
    } else {
      expect(result.value.cms).not.toHaveProperty('date');
    }
  }
  expect(article).toEqual(beforeArticle);
  expect(origin.omittedExclusiveInfo).toBe(omittedRef);
  expect(origin).toEqual(beforeOrigin);
  expect(bodyMarkdown).toEqual(beforeBody);
}

describe('checkFeaturedImage', () => {
  it.each(imageCases)('deve $label', (imageCase) => {
    expectImage(imageCase.image, imageCase.error);
  });
});

describe('checkExclusiveCredit', () => {
  it.each(exactCreditCases)(
    'deve aceitar $originType com o trecho exato no corpo e lista vazia',
    (exactCase) => {
      expectCredit(
        originOf(exactCase.originType, exactCase.credit, []),
        exactCase.bodyMarkdown,
        null,
      );
    },
  );

  it('deve aceitar o trecho exato depois de aparar os espaços do crédito', () => {
    expectCredit(
      originOf('exclusive_interview', '  em entrevista à redação  ', []),
      'A secretária falou em entrevista à redação sobre a obra.',
      null,
    );
  });

  it.each(exclusiveTypes)(
    'deve aceitar %s com crédito null e omissão não vazia',
    (originType) => {
      expectCredit(
        originOf(originType, null, ['o nome da fonte exclusiva']),
        'Texto sem o crédito no corpo.',
        null,
      );
    },
  );

  it.each(exclusiveTypes)(
    'deve aceitar %s com crédito ausente do corpo quando a omissão é não vazia',
    (originType) => {
      expectCredit(
        originOf(originType, 'trecho que não está no corpo', [
          'dado que fica só na nota',
        ]),
        'Corpo que não cita esse trecho.',
        null,
      );
    },
  );

  it.each(exclusiveTypes)(
    'deve recusar %s com crédito null e lista vazia',
    (originType) => {
      expectCredit(originOf(originType, null, []), 'Corpo sem nota.', {
        code: 'exclusive_credit_missing',
        originType,
      });
    },
  );

  it.each(exclusiveTypes)(
    'deve recusar %s com crédito vazio ou só espaços e lista vazia',
    (originType) => {
      expectCredit(originOf(originType, '', []), 'Corpo sem nota.', {
        code: 'exclusive_credit_missing',
        originType,
      });
      expectCredit(originOf(originType, '   ', []), 'Corpo sem nota.', {
        code: 'exclusive_credit_missing',
        originType,
      });
    },
  );

  it.each(blankOmissions)('deve recusar omissão $omitted', ({ omitted }) => {
    for (const originType of exclusiveTypes) {
      const origin = originOf(originType, null, omitted);

      expect(origin.omittedExclusiveInfo).toEqual(omitted);
      expectCredit(origin, 'Corpo sem nota útil.', {
        code: 'exclusive_credit_missing',
        originType,
      });
    }
  });

  it.each(exclusiveTypes)(
    'deve recusar %s quando o crédito não está no corpo e a lista é vazia',
    (originType) => {
      expectCredit(
        originOf(originType, 'trecho que não está no corpo', []),
        'Corpo que não cita esse trecho.',
        { code: 'exclusive_credit_missing', originType },
      );
    },
  );

  it('deve recusar diferença de caixa no trecho', () => {
    expectCredit(
      originOf('exclusive_report', 'Segundo a Prefeitura', []),
      'segundo a prefeitura anunciou a obra.',
      { code: 'exclusive_credit_missing', originType: 'exclusive_report' },
    );
  });

  it('deve recusar diferença de acento no trecho', () => {
    expectCredit(
      originOf('exclusive_interview', 'Vitória da Conquista', []),
      'A entrevista em Vitoria da Conquista segue.',
      { code: 'exclusive_credit_missing', originType: 'exclusive_interview' },
    );
  });

  it('deve aceitar o trecho na última linha', () => {
    const credit = 'apuração exclusiva da redação';
    expectCredit(
      originOf('exclusive_report', credit, []),
      `Abertura do texto.\n\n${credit}`,
      null,
    );
  });

  it.each(nonExclusiveTypes)(
    'deve aceitar %s sem crédito e com lista vazia',
    (originType) => {
      expectCredit(
        originOf(originType, null, []),
        'Corpo sem crédito no texto.',
        null,
      );
    },
  );
});

describe('checkNoFonteLine', () => {
  it.each(fonteRefusals)('deve recusar $label', (fonteCase) => {
    const error: FonteLineError = {
      code: 'fonte_line',
      lineNumber: fonteCase.lineNumber,
      line: fonteCase.line,
    };
    expectFonteLine(fonteCase.bodyMarkdown, error);
  });

  it.each(fonteAcceptances)('deve aceitar $label', (fonteCase) => {
    expectFonteLine(fonteCase.bodyMarkdown, null);
  });
});

describe('resolveCmsPublishStatus', () => {
  it('deve pedir publish quando publishAt é null, sem chave date', () => {
    const cms = resolveCmsPublishStatus(null, NEXT_TICK);

    expect(cms).toEqual({ status: 'publish' });
    expect(cms).not.toHaveProperty('date');
  });

  it('deve pedir future com date igual ao publishAt quando a data é posterior ao relógio', () => {
    const cms = resolveCmsPublishStatus(FUTURE, NEXT_TICK);

    expect(cms).toEqual({ status: 'future', date: FUTURE });
    if (cms.status === 'future') {
      expect(cms.date).toBe(FUTURE);
    }
  });

  it('deve pedir publish quando publishAt é anterior ao relógio', () => {
    const cms = resolveCmsPublishStatus(PAST, NEXT_TICK);

    expect(cms).toEqual({ status: 'publish' });
    expect(cms).not.toHaveProperty('date');
  });

  it('deve pedir publish quando publishAt é igual ao relógio', () => {
    const publishAt = new Date(NEXT_TICK.getTime());
    const cms = resolveCmsPublishStatus(publishAt, NEXT_TICK);

    expect(cms).toEqual({ status: 'publish' });
    expect(cms).not.toHaveProperty('date');
  });
});

describe('guardPublication', () => {
  it.each(notApprovedStatuses)(
    'deve recusar publicar em %s com not_approved',
    (status) => {
      expectPublicationRefused(
        articleReady({ status }),
        originOf('public_fact', null, []),
        CLEAN_BODY,
        { code: 'not_approved', status },
      );
    },
  );

  it('deve recusar publicação sem versão com no_current', () => {
    expectPublicationRefused(
      articleReady({ currentVersionId: null }),
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { code: 'no_current' },
    );
  });

  it('deve recusar publishAt inválido com invalid_publish_at', () => {
    const publishAt = new Date(Number.NaN);
    const article = articleReady({ publishAt });

    expect(Number.isNaN(publishAt.getTime())).toBe(true);
    expectPublicationRefused(
      article,
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { code: 'invalid_publish_at' },
    );
  });

  it('deve pedir publish quando publishAt é null, sem chave date', () => {
    expectPublicationStarted(
      articleReady({ publishAt: null }),
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { status: 'publish' },
    );
  });

  it('deve pedir future com date igual ao publishAt quando a data é posterior ao relógio', () => {
    expectPublicationStarted(
      articleReady({ publishAt: FUTURE }),
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { status: 'future', date: FUTURE },
    );
  });

  it('deve pedir publish quando publishAt é anterior ao relógio', () => {
    expectPublicationStarted(
      articleReady({ publishAt: PAST }),
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { status: 'publish' },
    );
  });

  it('deve pedir publish quando publishAt é igual ao relógio', () => {
    const publishAt = new Date(NEXT_TICK.getTime());

    expectPublicationStarted(
      articleReady({ publishAt }),
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { status: 'publish' },
    );
  });

  it('deve devolver a imagem, e não o crédito exclusivo, quando os dois falham', () => {
    const featuredImage: FeaturedImage = {
      assetId: 'asset-third',
      origin: 'third_party',
      credit: 'Foto de agência',
    };

    expectPublicationRefused(
      articleReady({ featuredImage }),
      originOf('exclusive_report', null, []),
      CLEAN_BODY,
      { code: 'featured_image_third_party', origin: 'third_party' },
    );
  });

  it('deve recusar official sem crédito com featured_image_credit_missing', () => {
    expectPublicationRefused(
      articleReady({
        featuredImage: {
          assetId: 'asset-official',
          origin: 'official',
          credit: '   ',
        },
      }),
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { code: 'featured_image_credit_missing', origin: 'official' },
    );
  });

  it('deve recusar crédito exclusivo ausente com exclusive_credit_missing', () => {
    expectPublicationRefused(
      articleReady(),
      originOf('exclusive_interview', null, []),
      CLEAN_BODY,
      {
        code: 'exclusive_credit_missing',
        originType: 'exclusive_interview',
      },
    );
  });

  it('deve recusar linha Fonte: com fonte_line', () => {
    const line = 'Fonte: Metro1';

    expectPublicationRefused(
      articleReady(),
      originOf('public_fact', null, []),
      `Abertura.\n${line}`,
      { code: 'fonte_line', lineNumber: 2, line },
    );
  });

  it('deve deixar a matéria publishing e preservar publishAt, featuredImage e approvedBy', () => {
    const publishAt = FUTURE;
    const featuredImage: FeaturedImage = {
      assetId: 'asset-1',
      origin: 'official',
      credit: 'Ascom Prefeitura',
    };
    const article = articleReady({
      approvedBy: 'policy:regra-1',
      publishAt,
      featuredImage,
    });

    expectPublicationStarted(
      article,
      originOf('public_fact', null, []),
      CLEAN_BODY,
      { status: 'future', date: publishAt },
    );
  });
});
