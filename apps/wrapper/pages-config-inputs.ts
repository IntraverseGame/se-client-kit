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

/** The origins of `rpcEndpoints`' URLs, or `undefined` when it is malformed. */
export const endpointOrigins = (
  rpcEndpoints: unknown,
): Set<string> | undefined => {
  if (!isRecord(rpcEndpoints)) return undefined;
  const origins = new Set<string>();
  for (const list of Object.values(rpcEndpoints)) {
    if (!Array.isArray(list)) return undefined;
    for (const endpoint of list as readonly unknown[]) {
      const url = isRecord(endpoint) ? endpoint["url"] : undefined;
      if (typeof url !== "string" || !URL.canParse(url)) return undefined;
      origins.add(new URL(url).origin);
    }
  }
  return origins;
};

/** Whether two lists hold the same entries, in any order. */
export const sameEntries = (
  left: ReadonlySet<string>,
  right: readonly string[],
): boolean =>
  left.size === new Set(right).size && right.every(entry => left.has(entry));
