import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { fidelityReportSchema } from './fidelity-report.js';
import { fidelityReportJsonSchema, rewriteOutputJsonSchema } from './llm-json-schema.js';
import { rewriteOutputSchema } from './rewrite-output.js';

const rewriteOutputFields = [
  'title',
  'subtitle',
  'section',
  'tags',
  'slug',
  'metaDescription',
  'bodyMarkdown',
  'origin',
  'directQuotes',
  'editorNotes',
  'checklist',
  'instagramCaption',
] as const;

function requiredOf(schema: unknown): string[] {
  if (typeof schema !== 'object' || schema === null || !('required' in schema)) {
    throw new Error('JSON Schema sem required');
  }
  const required = schema.required;
  if (!Array.isArray(required)) {
    throw new Error('required não é lista');
  }
  return required.map((key) => {
    if (typeof key !== 'string') {
      throw new Error('required com item que não é string');
    }
    return key;
  });
}

function propertyOf(schema: unknown, key: string): unknown {
  if (
    typeof schema !== 'object' ||
    schema === null ||
    !('properties' in schema)
  ) {
    throw new Error(`JSON Schema sem properties ao buscar ${key}`);
  }
  const properties = schema.properties;
  if (typeof properties !== 'object' || properties === null) {
    throw new Error(`properties inválido ao buscar ${key}`);
  }
  if (!Object.hasOwn(properties, key)) {
    throw new Error(`propriedade ausente: ${key}`);
  }
  return Reflect.get(properties, key) as unknown;
}

function itemsOf(schema: unknown): unknown {
  if (typeof schema !== 'object' || schema === null || !('items' in schema)) {
    throw new Error('JSON Schema de array sem items');
  }
  return schema.items;
}

function enumOf(schema: unknown): unknown[] {
  if (
    typeof schema !== 'object' ||
    schema === null ||
    !('enum' in schema) ||
    !Array.isArray(schema.enum)
  ) {
    throw new Error('JSON Schema sem enum');
  }
  return schema.enum;
}

describe('JSON Schema do LLM', () => {
  it('deve gerar JSON Schema a partir do Zod 4.6.7 já pinado, sem biblioteca extra', () => {
    expect(rewriteOutputJsonSchema).toEqual(
      z.toJSONSchema(rewriteOutputSchema),
    );
    expect(fidelityReportJsonSchema).toEqual(
      z.toJSONSchema(fidelityReportSchema),
    );
  });

  it('deve listar os campos obrigatórios e não incluir posição na home', () => {
    expect(requiredOf(rewriteOutputJsonSchema)).toEqual([
      ...rewriteOutputFields,
    ]);
    expect(requiredOf(propertyOf(rewriteOutputJsonSchema, 'origin'))).toEqual([
      'type',
      'realOutlet',
      'inTextCredit',
      'omittedExclusiveInfo',
    ]);
    expect(
      requiredOf(itemsOf(propertyOf(rewriteOutputJsonSchema, 'directQuotes'))),
    ).toEqual(['text', 'speaker']);
    expect(requiredOf(fidelityReportJsonSchema)).toEqual(['issues']);
    expect(
      requiredOf(itemsOf(propertyOf(fidelityReportJsonSchema, 'issues'))),
    ).toEqual(['claim', 'severity', 'reason']);

    expect(enumOf(propertyOf(rewriteOutputJsonSchema, 'section'))).toEqual([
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
    ]);
    expect(
      propertyOf(rewriteOutputJsonSchema, 'bodyMarkdown'),
    ).toMatchObject({ type: 'string', minLength: 300 });
    expect(propertyOf(rewriteOutputJsonSchema, 'bodyMarkdown')).not.toHaveProperty(
      'maxLength',
    );

    const llmSchemas = JSON.stringify({
      rewriteOutput: rewriteOutputJsonSchema,
      fidelityReport: fidelityReportJsonSchema,
    });
    for (const token of [
      '"lead"',
      '"highlight_2"',
      '"highlight_3"',
      '"none"',
      'homePosition',
      'HomePosition',
    ]) {
      expect(llmSchemas, token).not.toContain(token);
    }
  });
});
