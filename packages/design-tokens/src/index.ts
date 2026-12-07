import tokens from '../tokens.json' with { type: 'json' };

import { renderCssVariables } from './css-variables.js';

export { renderCssVariables };

export const cssVariables = renderCssVariables(tokens);
