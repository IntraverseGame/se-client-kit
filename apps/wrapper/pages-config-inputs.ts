// The input readers of the Pages configuration tool (pages-config.ts).

export const isRecord = (
  value: unknown,
): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Exactly an `https` origin, as `URL.origin` writes it. */
export const readSiteOrigin = (
  value: string | undefined,
): string | undefined => {
  if (value === undefined || value === "") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value
      ? value
      : undefined;
  } catch {
    return undefined;
  }
};

export const readJson = (value: string | undefined): unknown => {
  if (value === undefined || value.trim() === "") return undefined;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
};

export const readList = (value: string | undefined): string[] =>
  (value ?? "").split(/\s+/u).filter(entry => entry !== "");
