// Every chunk the Wrapper's entry imports gets a module script of its own in
// the page, before the entry's (specs/client-kit.md, How the Wrapper reaches
// the SuperEngine origin). A static `import` carries no integrity of its own:
// the browser fetches each chunk for its tag, under that tag's SRI, and the
// entry's `import` takes it from the module map instead of fetching it again.
// `<link rel="modulepreload">` would not do: Safari 16, which the build
// targets, ignores it and would fetch the chunk unchecked.

/** What this step reads of a bundle's file. */
type BundleFile = {
  readonly type: string;
  readonly imports?: readonly string[];
};

/** What this step reads of the page's entry chunk. */
type EntryChunk = {
  readonly fileName: string;
  readonly imports: readonly string[];
};

const refuse = (what: string): never => {
  throw new Error(`The Wrapper's page ${what}; the build is refused.`);
};

/** The chunks `entry` imports, directly or not, each after its own imports. */
const importsOf = (
  bundle: Readonly<Record<string, BundleFile>>,
  entry: EntryChunk,
): string[] => {
  const order: string[] = [];
  const seen = new Set([entry.fileName]);
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    const chunk = bundle[file];
    if (chunk?.type !== "chunk" || chunk.imports === undefined) {
      return refuse(`imports ${file}, which is not a chunk of the bundle`);
    }
    for (const imported of chunk.imports) visit(imported);
    order.push(file);
  };
  for (const imported of entry.imports) visit(imported);
  return order;
};

/**
 * `html` with a module script for each chunk its entry imports, before the
 * entry's own script tag, each after the chunks it imports. The integrity step
 * then gives every script its SRI.
 */
export const withChunkScripts = (
  html: string,
  base: string,
  bundle?: Readonly<Record<string, BundleFile>>,
  entry?: EntryChunk,
): string => {
  if (bundle === undefined || entry === undefined) {
    return refuse("has no entry chunk");
  }
  const files = importsOf(bundle, entry);
  if (files.length === 0) return html;
  const source = html.indexOf(`src="${base}${entry.fileName}"`);
  const at = source === -1 ? -1 : html.lastIndexOf("<script", source);
  if (at === -1) {
    return refuse(`has no script tag for its entry ${entry.fileName}`);
  }
  const scripts = files
    .map(
      file =>
        `<script type="module" crossorigin src="${base}${file}"></script>\n    `,
    )
    .join("");
  return `${html.slice(0, at)}${scripts}${html.slice(at)}`;
};
