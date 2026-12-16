import { z } from 'zod';

/** Escolha do editor na publicação. Não entra no schema enviado ao modelo. */
export const homePositionSchema = z.enum([
  'lead',
  'highlight_2',
  'highlight_3',
  'none',
]);

export type HomePosition = z.infer<typeof homePositionSchema>;
