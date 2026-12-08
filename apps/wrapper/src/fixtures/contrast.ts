// Test-only: WCAG contrast over the stylesheet's colours. `luminance` and
// `contrast` are copied from apps/reference-game/src/accessibility.test.ts:
// apps may not import each other.

export type Rgb = readonly [number, number, number];

/** The `#rrggbb` custom properties of the stylesheet's `:root` block. */
export const tokensOf = (stylesheet: string): ReadonlyMap<string, string> => {
  const start = stylesheet.indexOf(":root {");
  const body =
    start === -1 ? "" : stylesheet.slice(start, stylesheet.indexOf("}", start));
  return new Map(
    [...body.matchAll(/(--se-[\w-]+):\s*(#[0-9a-f]{6});/gu)].map(
      match => [match[1] ?? "", match[2] ?? ""] as const,
    ),
  );
};

export const rgbOf = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

/** The WCAG relative luminance of a colour. */
const luminance = (rgb: Rgb): number => {
  const [r = 0, g = 0, b = 0] = rgb.map(value => {
    const channel = value / 255;
    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The WCAG contrast ratio of two colours. */
export const contrast = (a: Rgb, b: Rgb): number => {
  const [high, low] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05);
};
