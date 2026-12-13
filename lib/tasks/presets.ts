/**
 * The settings each tool accepts from a task page or the URL, with the values
 * it understands. Task pages are checked against this in tests, and the tools
 * validate the same values when they read them.
 */
type Rule = (value: string) => boolean;

const oneOf =
  (...values: string[]): Rule =>
  (value) =>
    values.includes(value);

const wholeNumber =
  (min: number, max: number): Rule =>
  (value) =>
    /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;

export const PRESET_RULES: Readonly<Record<string, Readonly<Record<string, Rule>>>> = {
  'image-resizer': {
    mode: oneOf('resize', 'enlarge', 'compress'),
    kb: wholeNumber(1, 10240),
    width: wholeNumber(1, 20000),
    height: wholeNumber(1, 20000),
    unit: oneOf('px', 'percent'),
    percent: wholeNumber(5, 100),
    scale: oneOf('2', '3', '4'),
  },
  'image-converter': {
    to: oneOf('jpeg', 'png', 'webp', 'avif', 'gif', 'tiff', 'heif'),
  },
  'document-converter': {
    from: oneOf('pdf', 'docx', 'txt'),
    to: oneOf('pdf', 'docx', 'txt'),
  },
  'pdf-compress': {
    target: oneOf('500kb', '1mb', '2mb'),
  },
  'pdf-editor': {
    tool: oneOf('sign', 'fill', 'edit'),
  },
};

/** Problems with a preset, empty when every key and value is accepted. */
export function presetProblems(toolId: string, preset: Readonly<Record<string, string>> = {}): string[] {
  const rules = PRESET_RULES[toolId] ?? {};
  return Object.entries(preset).flatMap(([key, value]) => {
    const rule = rules[key];
    if (!rule) return [`${toolId} does not accept "${key}"`];
    return rule(value) ? [] : [`${toolId} does not accept ${key}=${value}`];
  });
}

/** Whether `value` is one the tool accepts for `key`. */
export function isAcceptedParam(toolId: string, key: string, value: string | null | undefined): value is string {
  if (value == null) return false;
  return PRESET_RULES[toolId]?.[key]?.(value) ?? false;
}
