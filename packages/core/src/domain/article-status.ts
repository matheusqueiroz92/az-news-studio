/** Os 12 status do plano, nesta ordem. */
export const articleStatuses = [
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
] as const;

export type ArticleStatus = (typeof articleStatuses)[number];
