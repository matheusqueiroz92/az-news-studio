import { z } from 'zod';

export const fidelityReportSchema = z.object({
  issues: z.array(
    z.object({
      claim: z.string(),
      severity: z.enum(['high', 'medium', 'low']),
      reason: z.string(),
    }),
  ),
});

export type FidelityReport = z.infer<typeof fidelityReportSchema>;
