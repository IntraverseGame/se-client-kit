// The hosted playground's key guard (RFC-013 D3, ADR-028): its site may hold
// the valid Snapshot vectors, never a private key of the vectors (the signed
// actions' test key). The keys are read from the vectors at check time and
// kept in memory: nothing here prints, returns, or writes one, only the names
// of the files that hold one.

/** A property that holds a private key, by its name. */
const KEY_PROPERTY = /^private_?key$/iu;

/**
 * The private keys in a parsed vector, lowercase, without `0x`, so a file is
 * searched for either spelling.
 */
export const keysIn = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(member => keysIn(member));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([name, member]) =>
    KEY_PROPERTY.test(name) && typeof member === "string"
      ? [member.toLowerCase().replace(/^0x/u, "")]
      : keysIn(member),
  );
};

/** The names of the files whose text holds any of `keys`, sorted. */
export const filesWithKeys = (
  keys: ReadonlySet<string>,
  files: ReadonlyMap<string, string>,
): string[] =>
  [...files]
    .filter(([, text]) => {
      const lower = text.toLowerCase();
      return [...keys].some(key => lower.includes(key));
    })
    .map(([name]) => name)
    .toSorted();
