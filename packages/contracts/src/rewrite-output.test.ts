import { describe, expect, it } from 'vitest';

import { fidelityReportSchema } from './fidelity-report.js';
import { homePositionSchema } from './home-position.js';
import type { HomePosition } from './home-position.js';
import { rewriteOutputSchema, sectionSchema } from './rewrite-output.js';
import type { RewriteOutput, Section } from './rewrite-output.js';

const sections = [
  'Política',
  'Vitória da Conquista',
  'Itapetinga',
  'Região',
  'Bahia e Brasil',
  'Esporte',
  'Cultura',
  'Serviço',
  'Entrevistas',
  'Opinião',
] as const satisfies readonly Section[];

const homePositions = [
  'lead',
  'highlight_2',
  'highlight_3',
  'none',
] as const satisfies readonly HomePosition[];

const originTypes = [
  'official_release',
  'public_fact',
  'wire',
  'exclusive_report',
  'exclusive_interview',
  'own',
] as const satisfies readonly RewriteOutput['origin']['type'][];

function chars(length: number): string {
  return 'a'.repeat(length);
}

function quote(text: string): RewriteOutput['directQuotes'][number] {
  return { text, speaker: 'Fulano' };
}

function minimumRewriteOutput(
  overrides: Partial<RewriteOutput> = {},
): RewriteOutput {
  return {
    title: chars(20),
    subtitle: chars(20),
    section: 'Política',
    tags: ['aa', 'bb', 'cc', 'dd'],
    slug: 'obra-no-centro',
    metaDescription: chars(80),
    bodyMarkdown: chars(300),
    origin: {
      type: 'public_fact',
      realOutlet: null,
      inTextCredit: null,
      omittedExclusiveInfo: [],
    },
    directQuotes: [],
    editorNotes: ['conferir a data'],
    checklist: ['nome do órgão'],
    instagramCaption: '',
    ...overrides,
  };
}

describe('rewriteOutputSchema', () => {
  it('deve aceitar um RewriteOutput no limite mínimo (título 20, corpo 300, 4 tags)', () => {
    const output = minimumRewriteOutput();

    expect(output.title).toHaveLength(20);
    expect(output.subtitle).toHaveLength(20);
    expect(output.bodyMarkdown).toHaveLength(300);
    expect(output.tags).toHaveLength(4);
    expect(output.metaDescription).toHaveLength(80);
    expect(output.origin.realOutlet).toBeNull();
    expect(output.origin.inTextCredit).toBeNull();

    const result = rewriteOutputSchema.safeParse(output);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(output);
    }
  });

  it('deve recusar título fora de 20–90, meta fora de 80–155, slug inválido, mais de 8 tags, mais de 3 citações, citação acima de 160 caracteres', () => {
    const invalidSlugs = [
      '',
      'Obra',
      'obra no centro',
      'obra_no_centro',
      '-obra',
      'obra-',
      'obra--centro',
      'ação',
      chars(81),
    ];
    const refused: Array<[string, Partial<RewriteOutput>]> = [
      ['título de 19', { title: chars(19) }],
      ['título de 91', { title: chars(91) }],
      ['meta de 79', { metaDescription: chars(79) }],
      ['meta de 156', { metaDescription: chars(156) }],
      ...invalidSlugs.map(
        (slug): [string, Partial<RewriteOutput>] => [`slug ${slug}`, { slug }],
      ),
      [
        '9 tags',
        { tags: Array.from({ length: 9 }, (_, index) => `t${index}`) },
      ],
      [
        '4 citações',
        {
          directQuotes: Array.from({ length: 4 }, () => quote(chars(10))),
        },
      ],
      ['citação de 161', { directQuotes: [quote(chars(161))] }],
    ];

    for (const [label, overrides] of refused) {
      const result = rewriteOutputSchema.safeParse(
        minimumRewriteOutput(overrides),
      );
      expect(result.success, label).toBe(false);
    }

    const accepted: Array<[string, Partial<RewriteOutput>]> = [
      ['título de 90', { title: chars(90) }],
      ['meta de 155', { metaDescription: chars(155) }],
      ['slug de 80', { slug: chars(80) }],
      [
        '8 tags',
        { tags: Array.from({ length: 8 }, (_, index) => `t${index}`) },
      ],
      [
        '3 citações de 160',
        {
          directQuotes: Array.from({ length: 3 }, () => quote(chars(160))),
        },
      ],
    ];

    for (const [label, overrides] of accepted) {
      const result = rewriteOutputSchema.safeParse(
        minimumRewriteOutput(overrides),
      );
      expect(result.success, label).toBe(true);
    }
  });

  it('deve aceitar as 10 editorias da spec e recusar outra', () => {
    expect(sectionSchema.options).toEqual([...sections]);

    for (const section of sections) {
      expect(sectionSchema.safeParse(section).success, section).toBe(true);
      const result = rewriteOutputSchema.safeParse(
        minimumRewriteOutput({ section }),
      );
      expect(result.success, section).toBe(true);
    }

    for (const section of ['Geral', 'politica', '']) {
      expect(sectionSchema.safeParse(section).success, section).toBe(false);
      const result = rewriteOutputSchema.safeParse({
        ...minimumRewriteOutput(),
        section,
      });
      expect(result.success, section).toBe(false);
    }
  });

  it('deve aceitar subtitle de 20 e 220 e recusar 19 e 221', () => {
    for (const length of [20, 220]) {
      const result = rewriteOutputSchema.safeParse(
        minimumRewriteOutput({ subtitle: chars(length) }),
      );
      expect(result.success, String(length)).toBe(true);
    }

    for (const length of [19, 221]) {
      const result = rewriteOutputSchema.safeParse(
        minimumRewriteOutput({ subtitle: chars(length) }),
      );
      expect(result.success, String(length)).toBe(false);
    }
  });

  it('deve aceitar instagramCaption de 1200 e recusar 1201', () => {
    const accepted = rewriteOutputSchema.safeParse(
      minimumRewriteOutput({ instagramCaption: chars(1200) }),
    );
    const refused = rewriteOutputSchema.safeParse(
      minimumRewriteOutput({ instagramCaption: chars(1201) }),
    );

    expect(accepted.success).toBe(true);
    expect(refused.success).toBe(false);
  });

  it('deve aceitar cada origin.type da seção 7 e recusar outro', () => {
    expect(rewriteOutputSchema.shape.origin.shape.type.options).toEqual([
      ...originTypes,
    ]);

    const base = minimumRewriteOutput();
    for (const type of originTypes) {
      const result = rewriteOutputSchema.safeParse(
        minimumRewriteOutput({ origin: { ...base.origin, type } }),
      );
      expect(result.success, type).toBe(true);
    }

    const refused = rewriteOutputSchema.safeParse({
      ...base,
      origin: { ...base.origin, type: 'rumor' },
    });
    expect(refused.success).toBe(false);
  });

  it('deve recusar menos de 4 tags', () => {
    const result = rewriteOutputSchema.safeParse(
      minimumRewriteOutput({ tags: ['aa', 'bb', 'cc'] }),
    );

    expect(result.success).toBe(false);
  });

  it('deve recusar editorNotes e checklist vazios', () => {
    const emptyNotes = rewriteOutputSchema.safeParse(
      minimumRewriteOutput({ editorNotes: [] }),
    );
    const emptyChecklist = rewriteOutputSchema.safeParse(
      minimumRewriteOutput({ checklist: [] }),
    );

    expect(emptyNotes.success).toBe(false);
    expect(emptyChecklist.success).toBe(false);
  });

  it('deve aceitar directQuotes vazio', () => {
    const result = rewriteOutputSchema.safeParse(
      minimumRewriteOutput({ directQuotes: [] }),
    );

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.directQuotes).toEqual([]);
    }
  });
});

describe('homePositionSchema', () => {
  it('deve aceitar lead, highlight_2, highlight_3 e none', () => {
    expect(homePositionSchema.options).toEqual([...homePositions]);

    for (const position of homePositions) {
      const result = homePositionSchema.safeParse(position);
      expect(result.success, position).toBe(true);
      if (result.success) {
        expect(result.data).toBe(position);
      }
    }
  });

  it('deve recusar posição que não seja lead, highlight_2, highlight_3 ou none', () => {
    for (const position of ['manchete', '', 'LEAD']) {
      expect(homePositionSchema.safeParse(position).success, position).toBe(
        false,
      );
    }
  });
});

describe('fidelityReportSchema', () => {
  it('deve aceitar relatório sem issues e com severidade high, medium ou low', () => {
    expect(fidelityReportSchema.safeParse({ issues: [] }).success).toBe(true);

    for (const severity of ['high', 'medium', 'low'] as const) {
      const result = fidelityReportSchema.safeParse({
        issues: [
          {
            claim: 'a prefeitura anunciou a obra',
            severity,
            reason: 'a fonte não traz essa afirmação',
          },
        ],
      });
      expect(result.success, severity).toBe(true);
    }

    const invalid = fidelityReportSchema.safeParse({
      issues: [{ claim: 'x', severity: 'urgent', reason: 'y' }],
    });
    expect(invalid.success).toBe(false);
  });
});
