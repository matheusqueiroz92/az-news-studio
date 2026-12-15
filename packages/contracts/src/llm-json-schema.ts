import { z } from 'zod';

import { fidelityReportSchema } from './fidelity-report.js';
import { rewriteOutputSchema } from './rewrite-output.js';

export const rewriteOutputJsonSchema = z.toJSONSchema(rewriteOutputSchema);

export const fidelityReportJsonSchema = z.toJSONSchema(fidelityReportSchema);
