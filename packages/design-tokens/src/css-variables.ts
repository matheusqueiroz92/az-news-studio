const REQUIRED_ROLES = [
  'primaria',
  'destaque',
  'perigo',
  'sucesso',
  'alerta',
] as const;

const THEMES = [
  ['light', 'claro', ':root'],
  ['dark', 'escuro', '.dark'],
] as const;

const SHADCN_COLOR_ALIASES = [
  ['background', 'fundo'],
  ['foreground', 'texto'],
  ['card', 'superficie'],
  ['border', 'borda'],
  ['ring', 'primaria'],
  ['primary', 'primaria'],
  ['accent', 'primaria-suave'],
  ['accent-foreground', 'texto'],
  ['destructive', 'perigo'],
  ['sidebar', 'marinho'],
] as const;

const FONT_FAMILIES = ['display', 'sans', 'serif'] as const;

type ThemeId = (typeof THEMES)[number][0];

type ColorToken = {
  name: string;
  value: Record<ThemeId, string>;
};

type NamedValue = {
  name: string;
  value: string;
};

type DesignTokens = {
  colors: readonly ColorToken[];
  spacing: readonly NamedValue[];
  radius: readonly NamedValue[];
  angles: readonly NamedValue[];
  fonts: readonly NamedValue[];
};

export function renderCssVariables(input: unknown): string {
  const tokens = parseDesignTokens(input);
  const shared = [
    ...namedDeclarations(tokens.spacing),
    ...namedDeclarations(tokens.radius),
    ...namedDeclarations(tokens.angles),
    ...namedDeclarations(tokens.fonts),
  ];
  const blocks = THEMES.map(([theme, , selector]) => {
    const body = [
      ...tokens.colors.map((token) =>
        declaration(token.name, token.value[theme]),
      ),
      ...SHADCN_COLOR_ALIASES.map(([cssName, tokenName]) =>
        declaration(cssName, colorValue(tokens.colors, tokenName, theme)),
      ),
      ...(theme === 'light' ? shared : []),
    ];
    return `${selector} {\n${body.join('\n')}\n}`;
  });
  return `${blocks.join('\n')}\n`;
}

function namedDeclarations(tokens: readonly NamedValue[]): string[] {
  return tokens.map((token) => declaration(token.name, token.value));
}

// shortcut: valor do token entra cru no CSS; escapar quando um token tiver ';' ou '}'.
function declaration(name: string, value: string): string {
  return `  --${name}: ${value};`;
}

function colorValue(
  colors: readonly ColorToken[],
  name: string,
  theme: ThemeId,
): string {
  return requireColor(colors, name).value[theme];
}

function requireColor(colors: readonly ColorToken[], name: string): ColorToken {
  const token = colors.find((item) => item.name === name);
  if (token === undefined) {
    throw new Error(`tokens.json sem o papel ${name}`);
  }
  return token;
}

function parseDesignTokens(input: unknown): DesignTokens {
  const root = asRecord(input, 'tokens.json sem o tema claro');
  const color = asRecord(root.color, 'tokens.json sem o tema claro');
  requireThemes(color);
  const colors = parseColors(color);
  for (const name of requiredColorNames()) {
    requireColor(colors, name);
  }
  return {
    colors,
    spacing: parseScalars(root.spacing, 'espaço'),
    radius: parseScalars(root.radius, 'raio'),
    angles: parseScalars(root.angulo, 'ângulo'),
    fonts: parseFonts(root.type),
  };
}

function requiredColorNames(): string[] {
  return [
    ...REQUIRED_ROLES,
    ...SHADCN_COLOR_ALIASES.map(([, tokenName]) => tokenName),
  ];
}

function requireThemes(color: Record<string, unknown>): void {
  const themes = Array.isArray(color.themes) ? color.themes : [];
  for (const [id, label] of THEMES) {
    const found = themes.some((theme) => isRecord(theme) && theme.id === id);
    if (!found) {
      throw new Error(`tokens.json sem o tema ${label}`);
    }
  }
}

function parseColors(color: Record<string, unknown>): ColorToken[] {
  if (!Array.isArray(color.tokens)) {
    throw new Error('tokens.json sem o papel primaria');
  }
  return color.tokens.map((item) => {
    const token = asRecord(item, 'tokens.json sem o papel primaria');
    if (typeof token.name !== 'string') {
      throw new Error('tokens.json sem o papel primaria');
    }
    const value = asRecord(
      token.value,
      `tokens.json sem o tema claro no papel ${token.name}`,
    );
    return {
      name: token.name,
      value: {
        light: themeColor(value, 'light', token.name),
        dark: themeColor(value, 'dark', token.name),
      },
    };
  });
}

function themeColor(
  value: Record<string, unknown>,
  theme: ThemeId,
  name: string,
): string {
  const color = value[theme];
  if (typeof color !== 'string') {
    const label = theme === 'light' ? 'claro' : 'escuro';
    throw new Error(`tokens.json sem o tema ${label} no papel ${name}`);
  }
  return color;
}

function parseScalars(value: unknown, label: string): NamedValue[] {
  const group = asRecord(value, `tokens.json sem ${label}`);
  if (!Array.isArray(group.tokens)) {
    throw new Error(`tokens.json sem ${label}`);
  }
  return group.tokens.map((item) => {
    const token = asRecord(item, `tokens.json sem ${label}`);
    if (typeof token.name !== 'string' || typeof token.value !== 'string') {
      throw new Error(`tokens.json sem ${label}`);
    }
    return { name: token.name, value: token.value };
  });
}

function parseFonts(value: unknown): NamedValue[] {
  const type = asRecord(value, 'tokens.json sem a família display');
  const families = asRecord(type.families, 'tokens.json sem a família display');
  return FONT_FAMILIES.map((family) => {
    const font = families[family];
    if (typeof font !== 'string' || font.length === 0) {
      throw new Error(`tokens.json sem a família ${family}`);
    }
    return { name: `font-${family}`, value: font };
  });
}

function asRecord(value: unknown, message: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(message);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
