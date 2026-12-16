import { z } from 'zod';

export const sectionSchema = z.enum([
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

export type Section = z.infer<typeof sectionSchema>;

export const rewriteOutputSchema = z.object({
  title: z.string().min(20).max(90),
  subtitle: z.string().min(20).max(220),
  section: sectionSchema,
  tags: z.array(z.string().min(2)).min(4).max(8),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  metaDescription: z.string().min(80).max(155),
  // min 300 de propósito: fonte curta gera matéria curta (caso B4). Não subir.
  bodyMarkdown: z.string().min(300),
  origin: z.object({
    type: z.enum([
      'official_release',
      'public_fact',
      'wire',
      'exclusive_report',
      'exclusive_interview',
      'own',
    ]),
    realOutlet: z.string().nullable(),
    inTextCredit: z.string().nullable(),
    omittedExclusiveInfo: z.array(z.string()),
  }),
  directQuotes: z
    .array(z.object({ text: z.string().max(160), speaker: z.string() }))
    .max(3),
  editorNotes: z.array(z.string()).min(1),
  checklist: z.array(z.string()).min(1),
  instagramCaption: z.string().max(1200),
});

export type RewriteOutput = z.infer<typeof rewriteOutputSchema>;
