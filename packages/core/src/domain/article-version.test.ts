import { describe, expect, it } from 'vitest';

import { FakeClock } from '../../test/fakes/fake-clock.js';
import { articleStatuses } from './article.js';
import type {
  Article,
  ArticleId,
  ArticleStatus,
  FeaturedImage,
} from './article.js';
import {
  appendAiVersion,
  editArticleVersion,
  resolveCurrentVersion,
} from './article-version.js';
import type {
  ArticleVersion,
  ArticleVersionId,
  CurrentMismatchError,
  TiedCurrentError,
  UserId,
  VersionHistoryError,
} from './article-version.js';

type TestOutput = {
  title: string;
  body: string;
};

const ARTICLE_ID: ArticleId = 'article-1';
const OTHER_ARTICLE_ID: ArticleId = 'article-2';
const USER_ID: UserId = 'user-1';
const EDITOR_ID: UserId = 'user-editor';
const VERSION_A: ArticleVersionId = 'version-a';
const VERSION_B: ArticleVersionId = 'version-b';
const VERSION_C: ArticleVersionId = 'version-c';
const VERSION_NEW: ArticleVersionId = 'version-new';

const BORN_AT = new Date('2026-11-25T21:18:00.000Z');
const PRIOR_UPDATE = new Date('2026-11-25T21:40:00.000Z');
const NEXT_TICK = new Date('2026-11-25T22:05:00.000Z');

const outsideReview: readonly ArticleStatus[] = articleStatuses.filter(
  (status) => status !== 'in_review',
);

type HistoryEntry = {
  id: ArticleVersionId;
  number: number;
};

type MismatchCase = {
  label: string;
  currentVersionId: ArticleVersionId | null;
  latestVersionId: ArticleVersionId | null;
  editorVersionId: ArticleVersionId;
  entries: readonly HistoryEntry[];
};

const mismatchCases: readonly MismatchCase[] = [
  {
    label: 'ponteiro nulo com versão no histórico',
    currentVersionId: null,
    latestVersionId: VERSION_A,
    editorVersionId: VERSION_A,
    entries: [{ id: VERSION_A, number: 1 }],
  },
  {
    label: 'ponteiro numa versão que não é a de maior número',
    currentVersionId: VERSION_A,
    latestVersionId: VERSION_B,
    editorVersionId: VERSION_A,
    entries: [
      { id: VERSION_A, number: 1 },
      { id: VERSION_B, number: 2 },
    ],
  },
];

type HeldInputs = {
  article: Article;
  versions: readonly ArticleVersion<TestOutput>[];
  versionRefs: readonly ArticleVersion<TestOutput>[];
  beforeArticle: Article;
  beforeVersions: readonly ArticleVersion<TestOutput>[];
};

function articleIn(
  status: ArticleStatus,
  currentVersionId: ArticleVersionId | null,
): Article {
  return {
    id: ARTICLE_ID,
    status,
    createdAt: new Date(BORN_AT),
    updatedAt: new Date(PRIOR_UPDATE),
    currentVersionId,
    approvedBy: null,
    approvedAt: null,
    publishAt: null,
    featuredImage: null,
  };
}

function aiVersion(
  id: ArticleVersionId,
  number: number,
  output: TestOutput,
  articleId: ArticleId = ARTICLE_ID,
): ArticleVersion<TestOutput> {
  return {
    id,
    articleId,
    number,
    author: 'ai',
    createdBy: null,
    output,
  };
}

function humanVersion(
  id: ArticleVersionId,
  number: number,
  output: TestOutput,
  createdBy: UserId,
): ArticleVersion<TestOutput> {
  return {
    id,
    articleId: ARTICLE_ID,
    number,
    author: 'human',
    createdBy,
    output,
  };
}

function historyFrom(
  entries: readonly HistoryEntry[],
): readonly ArticleVersion<TestOutput>[] {
  return entries.map((entry) =>
    aiVersion(entry.id, entry.number, {
      title: `Título ${entry.id}`,
      body: `Corpo ${entry.id}`,
    }),
  );
}

function versionById(
  versions: readonly ArticleVersion<TestOutput>[],
  id: ArticleVersionId,
): ArticleVersion<TestOutput> {
  const found = versions.find((version) => version.id === id);
  if (found === undefined) {
    throw new Error(`versão ${id} ausente do histórico`);
  }
  return found;
}

function hold(
  article: Article,
  versions: readonly ArticleVersion<TestOutput>[],
): HeldInputs {
  return {
    article,
    versions,
    versionRefs: [...versions],
    beforeArticle: structuredClone(article),
    beforeVersions: structuredClone(versions),
  };
}

function expectInputsIntact(held: HeldInputs): void {
  expect(held.article).toEqual(held.beforeArticle);
  expect(held.versions).toEqual(held.beforeVersions);
  expect(held.versions).toHaveLength(held.versionRefs.length);
  held.versionRefs.forEach((version, index) => {
    expect(held.versions[index]).toBe(version);
  });
}

function expectHistoryRejected(
  article: Article,
  versions: readonly ArticleVersion<TestOutput>[],
  current: ArticleVersion<TestOutput>,
  error: VersionHistoryError,
): void {
  const held = hold(article, versions);
  const appendOutput: TestOutput = {
    title: 'Não grava',
    body: 'Recusa da IA.',
  };
  const editOutput: TestOutput = {
    title: 'Não grava',
    body: 'Recusa do editor.',
  };
  const beforeAppendOutput = structuredClone(appendOutput);
  const beforeEditOutput = structuredClone(editOutput);
  const beforeCurrent = structuredClone(current);

  expect(resolveCurrentVersion(article, versions)).toEqual({
    ok: false,
    error,
  });

  const appendClock = new FakeClock(NEXT_TICK);
  const appended = appendAiVersion({
    article,
    versions,
    output: appendOutput,
    versionId: VERSION_NEW,
    clock: appendClock,
  });

  expect(appendClock.nowCount).toBe(0);
  expect(appended).toEqual({ ok: false, error });

  const editClock = new FakeClock(NEXT_TICK);
  const edited = editArticleVersion({
    article,
    versions,
    current,
    output: editOutput,
    userId: USER_ID,
    versionId: VERSION_NEW,
    clock: editClock,
  });

  expect(editClock.nowCount).toBe(0);
  expect(edited).toEqual({ ok: false, error });
  expectInputsIntact(held);
  expect(current).toEqual(beforeCurrent);
  expect(appendOutput).toEqual(beforeAppendOutput);
  expect(editOutput).toEqual(beforeEditOutput);
}

describe('appendAiVersion', () => {
  it('deve nascer a primeira versão com author ai, createdBy null e number 1, com o ponteiro nela e o status intacto', () => {
    const output: TestOutput = {
      title: 'Prefeitura anuncia obra no centro',
      body: 'Corpo da primeira versão.',
    };
    const article = articleIn('rewriting', null);
    const versions: readonly ArticleVersion<TestOutput>[] = [];
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeOutput = structuredClone(output);

    const result = appendAiVersion({
      article,
      versions,
      output,
      versionId: VERSION_A,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        article: {
          id: ARTICLE_ID,
          status: 'rewriting',
          createdAt: article.createdAt,
          updatedAt: NEXT_TICK,
          currentVersionId: VERSION_A,
          approvedBy: null,
          approvedAt: null,
          publishAt: null,
          featuredImage: null,
        },
        version: {
          id: VERSION_A,
          articleId: ARTICLE_ID,
          number: 1,
          author: 'ai',
          createdBy: null,
          output,
        },
      },
    });
    if (result.ok) {
      expect(result.value.article).not.toBe(article);
      expect(result.value.version.output).toBe(output);
    }
    expectInputsIntact(held);
    expect(output).toEqual(beforeOutput);
  });

  it('deve apontar currentVersionId para a versão nova e deixar a anterior o mesmo objeto', () => {
    const previousOutput: TestOutput = {
      title: 'Primeira versão',
      body: 'Texto que permanece o mesmo objeto.',
    };
    const nextOutput: TestOutput = {
      title: 'Segunda versão',
      body: 'Texto da versão nova.',
    };
    const previous = aiVersion(VERSION_A, 1, previousOutput);
    const versions = [previous];
    const article = articleIn('in_review', previous.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);

    const result = appendAiVersion({
      article,
      versions,
      output: nextOutput,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        article: {
          id: ARTICLE_ID,
          status: 'in_review',
          createdAt: article.createdAt,
          updatedAt: NEXT_TICK,
          currentVersionId: VERSION_NEW,
          approvedBy: null,
          approvedAt: null,
          publishAt: null,
          featuredImage: null,
        },
        version: {
          id: VERSION_NEW,
          articleId: ARTICLE_ID,
          number: 2,
          author: 'ai',
          createdBy: null,
          output: nextOutput,
        },
      },
    });
    if (result.ok) {
      expect(result.value.article).not.toBe(article);
      expect(result.value.version).not.toBe(previous);
      expect(result.value.version.output).toBe(nextOutput);
      expect(result.value.article.currentVersionId).toBe(VERSION_NEW);
    }
    expect(versions[0]).toBe(previous);
    expect(previous.output).toBe(previousOutput);
    expectInputsIntact(held);
  });
});

describe('editArticleVersion', () => {
  it('deve criar a versão humana com o output informado, createdBy igual ao usuário e o número seguinte ao maior, com a matéria ainda em in_review', () => {
    const firstOutput: TestOutput = {
      title: 'Primeira versão',
      body: 'Texto da IA.',
    };
    const latestOutput: TestOutput = {
      title: 'Versão humana anterior',
      body: 'Texto já editado uma vez.',
    };
    const edited: TestOutput = {
      title: 'Título informado pelo editor',
      body: 'Corpo informado por inteiro, sem merge.',
    };
    const first = aiVersion(VERSION_A, 1, firstOutput);
    const latest = humanVersion(VERSION_B, 3, latestOutput, USER_ID);
    const versions = [first, latest];
    const article = articleIn('in_review', latest.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeEdited = structuredClone(edited);

    const result = editArticleVersion({
      article,
      versions,
      current: latest,
      output: edited,
      userId: EDITOR_ID,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        article: {
          id: ARTICLE_ID,
          status: 'in_review',
          createdAt: article.createdAt,
          updatedAt: NEXT_TICK,
          currentVersionId: VERSION_NEW,
          approvedBy: null,
          approvedAt: null,
          publishAt: null,
          featuredImage: null,
        },
        version: {
          id: VERSION_NEW,
          articleId: ARTICLE_ID,
          number: 4,
          author: 'human',
          createdBy: EDITOR_ID,
          output: edited,
        },
      },
    });
    if (result.ok) {
      expect(result.value.article).not.toBe(article);
      expect(result.value.version).not.toBe(latest);
      expect(result.value.version.output).toBe(edited);
    }
    expect(versions[0]).toBe(first);
    expect(versions[1]).toBe(latest);
    expectInputsIntact(held);
    expect(edited).toEqual(beforeEdited);
  });

  it('deve manter o output da versão anterior byte a byte depois da edição', () => {
    const previousOutput: TestOutput = {
      title: 'Título que não pode mudar',
      body: 'Primeira linha.\nSegunda linha, byte a byte.',
    };
    const edited: TestOutput = {
      title: 'Título novo',
      body: 'Corpo novo, diferente do anterior.',
    };
    const previous = aiVersion(VERSION_A, 1, previousOutput);
    const versions = [previous];
    const article = articleIn('in_review', previous.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const titleBefore = previous.output.title;
    const bodyBefore = previous.output.body;
    const jsonBefore = JSON.stringify(previous.output);

    const result = editArticleVersion({
      article,
      versions,
      current: previous,
      output: edited,
      userId: EDITOR_ID,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.version.output).toBe(edited);
      expect(result.value.version.output).not.toBe(previousOutput);
      expect(result.value.article.updatedAt).toEqual(NEXT_TICK);
    }
    expect(previous.output.title).toBe(titleBefore);
    expect(previous.output.body).toBe(bodyBefore);
    expect(JSON.stringify(previous.output)).toBe(jsonBefore);
    expect(previous.output).toBe(previousOutput);
    expect(versions[0]).toBe(previous);
    expectInputsIntact(held);
  });

  it.each(outsideReview)(
    'deve recusar edição em %s com not_in_review',
    (status) => {
      const current = aiVersion(VERSION_A, 1, {
        title: 'Em revisão',
        body: 'Só in_review edita.',
      });
      const versions = [current];
      const article = articleIn(status, current.id);
      const output: TestOutput = {
        title: 'Tentativa',
        body: 'Não grava.',
      };
      const clock = new FakeClock(NEXT_TICK);
      const held = hold(article, versions);
      const beforeOutput = structuredClone(output);

      const result = editArticleVersion({
        article,
        versions,
        current,
        output,
        userId: USER_ID,
        versionId: VERSION_NEW,
        clock,
      });

      expect(clock.nowCount).toBe(0);
      expect(result).toEqual({
        ok: false,
        error: { code: 'not_in_review', status },
      });
      expectInputsIntact(held);
      expect(output).toEqual(beforeOutput);
    },
  );

  it('deve recusar edição sem versão com no_current', () => {
    const current = aiVersion(VERSION_A, 1, {
      title: 'Solta',
      body: 'Não está no histórico.',
    });
    const versions: readonly ArticleVersion<TestOutput>[] = [];
    const article = articleIn('in_review', null);
    const output: TestOutput = {
      title: 'Edição',
      body: 'Não grava.',
    };
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeCurrent = structuredClone(current);
    const beforeOutput = structuredClone(output);

    expect(resolveCurrentVersion(article, versions)).toEqual({
      ok: true,
      value: null,
    });

    const result = editArticleVersion({
      article,
      versions,
      current,
      output,
      userId: USER_ID,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(0);
    expect(result).toEqual({
      ok: false,
      error: { code: 'no_current' },
    });
    expectInputsIntact(held);
    expect(current).toEqual(beforeCurrent);
    expect(output).toEqual(beforeOutput);
  });

  it('deve recusar current que não é a versão do ponteiro com not_current', () => {
    const olderOutput: TestOutput = {
      title: 'Antiga',
      body: 'O editor ainda está nesta.',
    };
    const latestOutput: TestOutput = {
      title: 'Atual',
      body: 'Outra versão chegou enquanto o editor editava.',
    };
    const edited: TestOutput = {
      title: 'Salvar por cima',
      body: 'Não grava sobre a versão que deixou de ser a atual.',
    };
    const older = aiVersion(VERSION_A, 1, olderOutput);
    const latest = aiVersion(VERSION_B, 2, latestOutput);
    const versions = [older, latest];
    const article = articleIn('in_review', latest.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeEdited = structuredClone(edited);

    const result = editArticleVersion({
      article,
      versions,
      current: older,
      output: edited,
      userId: EDITOR_ID,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(0);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'not_current',
        currentVersionId: latest.id,
        versionId: older.id,
      },
    });
    expect(versions[0]).toBe(older);
    expect(versions[1]).toBe(latest);
    expectInputsIntact(held);
    expect(edited).toEqual(beforeEdited);
  });

  it('deve recusar current de outra matéria com not_current mesmo com o id do ponteiro', () => {
    const ownOutput: TestOutput = {
      title: 'Desta matéria',
      body: 'Versão apontada pelo ponteiro.',
    };
    const foreignOutput: TestOutput = {
      title: 'Outra matéria',
      body: 'O mesmo id não autoriza a edição.',
    };
    const edited: TestOutput = {
      title: 'Tentativa',
      body: 'Não grava.',
    };
    const own = aiVersion(VERSION_A, 1, ownOutput);
    const foreign = aiVersion(own.id, 1, foreignOutput, OTHER_ARTICLE_ID);
    const versions = [own];
    const article = articleIn('in_review', own.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeForeign = structuredClone(foreign);
    const beforeEdited = structuredClone(edited);

    const result = editArticleVersion({
      article,
      versions,
      current: foreign,
      output: edited,
      userId: EDITOR_ID,
      versionId: VERSION_NEW,
      clock,
    });

    expect(article.currentVersionId).toBe(own.id);
    expect(foreign.id).toBe(own.id);
    expect(foreign.articleId).toBe(OTHER_ARTICLE_ID);
    expect(clock.nowCount).toBe(0);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'not_current',
        currentVersionId: own.id,
        versionId: foreign.id,
      },
    });
    expect(versions[0]).toBe(own);
    expectInputsIntact(held);
    expect(foreign).toEqual(beforeForeign);
    expect(edited).toEqual(beforeEdited);
  });
});

describe('resolveCurrentVersion', () => {
  it('deve recusar duas versões empatadas no maior número com tied_current', () => {
    const low = aiVersion(VERSION_A, 1, {
      title: 'Abaixo do máximo',
      body: 'Número 1 não desempata.',
    });
    const firstTie = aiVersion(VERSION_B, 2, {
      title: 'Empate',
      body: 'Primeira do maior número.',
    });
    const secondTie = aiVersion(VERSION_C, 2, {
      title: 'Empate',
      body: 'Segunda do maior número.',
    });
    const versions = [firstTie, low, secondTie];
    const versionIds: readonly ArticleVersionId[] = [firstTie.id, secondTie.id];
    const article = articleIn('in_review', firstTie.id);
    const error: TiedCurrentError = {
      code: 'tied_current',
      number: 2,
      versionIds,
    };

    expectHistoryRejected(article, versions, firstTie, error);
  });

  it.each(mismatchCases)(
    'deve recusar ponteiro divergente ($label) com current_mismatch',
    (mismatchCase) => {
      const versions = historyFrom(mismatchCase.entries);
      const current = versionById(versions, mismatchCase.editorVersionId);
      const article = articleIn('in_review', mismatchCase.currentVersionId);
      const error: CurrentMismatchError = {
        code: 'current_mismatch',
        currentVersionId: mismatchCase.currentVersionId,
        latestVersionId: mismatchCase.latestVersionId,
      };

      expectHistoryRejected(article, versions, current, error);
    },
  );

  it('deve ignorar versão de outra matéria, resolver a versão 1 e gerar number 2', () => {
    const ownOutput: TestOutput = {
      title: 'Desta matéria',
      body: 'Versão 1, a única que conta.',
    };
    const otherOutput: TestOutput = {
      title: 'Outra matéria',
      body: 'Versão 5 fica fora do cálculo.',
    };
    const nextOutput: TestOutput = {
      title: 'Segunda versão',
      body: 'Número seguinte ao desta matéria.',
    };
    const own = aiVersion(VERSION_A, 1, ownOutput);
    const other = aiVersion(VERSION_B, 5, otherOutput, OTHER_ARTICLE_ID);
    const versions = [other, own];
    const article = articleIn('rewriting', own.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeNextOutput = structuredClone(nextOutput);

    const resolved = resolveCurrentVersion(article, versions);

    expect(resolved).toEqual({ ok: true, value: own });
    if (resolved.ok) {
      expect(resolved.value).toBe(own);
    }

    const appended = appendAiVersion({
      article,
      versions,
      output: nextOutput,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(appended).toEqual({
      ok: true,
      value: {
        article: {
          id: ARTICLE_ID,
          status: 'rewriting',
          createdAt: article.createdAt,
          updatedAt: NEXT_TICK,
          currentVersionId: VERSION_NEW,
          approvedBy: null,
          approvedAt: null,
          publishAt: null,
          featuredImage: null,
        },
        version: {
          id: VERSION_NEW,
          articleId: ARTICLE_ID,
          number: 2,
          author: 'ai',
          createdBy: null,
          output: nextOutput,
        },
      },
    });
    if (appended.ok) {
      expect(appended.value.version).not.toBe(own);
      expect(appended.value.version).not.toBe(other);
      expect(appended.value.version.output).toBe(nextOutput);
    }
    expect(versions[0]).toBe(other);
    expect(versions[1]).toBe(own);
    expectInputsIntact(held);
    expect(nextOutput).toEqual(beforeNextOutput);
  });
});

function articleWithPublication(
  status: ArticleStatus,
  currentVersionId: ArticleVersionId | null,
): Article {
  return {
    ...articleIn(status, currentVersionId),
    approvedBy: 'policy:regra-1',
    approvedAt: new Date('2026-11-25T21:50:00.000Z'),
    publishAt: new Date('2026-11-26T12:00:00.000Z'),
    featuredImage: {
      assetId: 'asset-1',
      origin: 'stock',
      credit: null,
    } satisfies FeaturedImage,
  };
}

describe('cópia dos campos de publicação', () => {
  it('deve preservar approvedBy, approvedAt, publishAt e featuredImage em appendAiVersion', () => {
    const output: TestOutput = {
      title: 'Versão que preserva a publicação',
      body: 'O corpo novo não mexe nos quatro campos.',
    };
    const article = articleWithPublication('rewriting', null);
    const versions: readonly ArticleVersion<TestOutput>[] = [];
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeOutput = structuredClone(output);

    const result = appendAiVersion({
      article,
      versions,
      output,
      versionId: VERSION_NEW,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        article: {
          id: ARTICLE_ID,
          status: 'rewriting',
          createdAt: article.createdAt,
          updatedAt: NEXT_TICK,
          currentVersionId: VERSION_NEW,
          approvedBy: article.approvedBy,
          approvedAt: article.approvedAt,
          publishAt: article.publishAt,
          featuredImage: article.featuredImage,
        },
        version: {
          id: VERSION_NEW,
          articleId: ARTICLE_ID,
          number: 1,
          author: 'ai',
          createdBy: null,
          output,
        },
      },
    });
    if (result.ok) {
      expect(result.value.article).not.toBe(article);
      expect(result.value.article.approvedBy).toBe(article.approvedBy);
      expect(result.value.article.approvedAt).toBe(article.approvedAt);
      expect(result.value.article.publishAt).toBe(article.publishAt);
      expect(result.value.article.featuredImage).toBe(article.featuredImage);
      expect(result.value.version.output).toBe(output);
    }
    expectInputsIntact(held);
    expect(output).toEqual(beforeOutput);
  });

  it('deve preservar approvedBy, approvedAt, publishAt e featuredImage em editArticleVersion', () => {
    const output: TestOutput = {
      title: 'Edição que preserva a publicação',
      body: 'O corpo editado também não mexe nos quatro campos.',
    };
    const current = aiVersion(VERSION_A, 1, {
      title: 'Atual',
      body: 'Texto atual.',
    });
    const versions = [current];
    const article = articleWithPublication('in_review', current.id);
    const clock = new FakeClock(NEXT_TICK);
    const held = hold(article, versions);
    const beforeOutput = structuredClone(output);

    const result = editArticleVersion({
      article,
      versions,
      current,
      output,
      userId: EDITOR_ID,
      versionId: VERSION_B,
      clock,
    });

    expect(clock.nowCount).toBe(1);
    expect(result).toEqual({
      ok: true,
      value: {
        article: {
          id: ARTICLE_ID,
          status: 'in_review',
          createdAt: article.createdAt,
          updatedAt: NEXT_TICK,
          currentVersionId: VERSION_B,
          approvedBy: article.approvedBy,
          approvedAt: article.approvedAt,
          publishAt: article.publishAt,
          featuredImage: article.featuredImage,
        },
        version: {
          id: VERSION_B,
          articleId: ARTICLE_ID,
          number: 2,
          author: 'human',
          createdBy: EDITOR_ID,
          output,
        },
      },
    });
    if (result.ok) {
      expect(result.value.article).not.toBe(article);
      expect(result.value.version).not.toBe(current);
      expect(result.value.article.approvedBy).toBe(article.approvedBy);
      expect(result.value.article.approvedAt).toBe(article.approvedAt);
      expect(result.value.article.publishAt).toBe(article.publishAt);
      expect(result.value.article.featuredImage).toBe(article.featuredImage);
      expect(result.value.version.output).toBe(output);
    }
    expect(versions[0]).toBe(current);
    expectInputsIntact(held);
    expect(output).toEqual(beforeOutput);
  });
});
