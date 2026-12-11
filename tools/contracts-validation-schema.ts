// The Snapshot schemas without their annotations, for validation
// (specs/client-kit/the-contracts-package.md): packages/contracts'
// `src/generated/snapshot-validation.ts` and
// `src/generated/snapshot-v2-validation.ts`, written by
// tools/generate-contracts.ts with the other generated files.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BANNER } from "./contracts-catalog.ts";

/** The keywords that only annotate: they never change a validation's result. */
const ANNOTATIONS = new Set(["title", "description", "$comment", "examples"]);

/** The keywords whose value is a schema, or an array of schemas. */
const SUBSCHEMAS = new Set([
  "additionalProperties",
  "allOf",
  "anyOf",
  "contains",
  "else",
  "if",
  "items",
  "not",
  "oneOf",
  "prefixItems",
  "propertyNames",
  "then",
  "unevaluatedItems",
  "unevaluatedProperties",
]);

/** The keywords whose value maps names to schemas: a key there is a name. */
const SCHEMA_MAPS = new Set([
  "$defs",
  "dependentSchemas",
  "patternProperties",
  "properties",
]);

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The schema without its annotations: the `title`, `description`, `$comment`,
 * and `examples` of the schema and of every schema inside it, and nothing else.
 * The walk follows the schema's structure, so a key of `properties` or `$defs`
 * is a name (a property named `title` stays), and the data of `const`, `enum`,
 * and `default` is kept as it is. Removing a member moves no other one, so
 * every `schemaPath` a validation issue reports is unchanged.
 */
export const withoutAnnotations = (schema: unknown): unknown => {
  if (!isObject(schema)) return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([keyword]) => !ANNOTATIONS.has(keyword))
      .map(([keyword, value]) => {
        if (SCHEMA_MAPS.has(keyword) && isObject(value)) {
          return [
            keyword,
            Object.fromEntries(
              Object.entries(value).map(([name, sub]) => [
                name,
                withoutAnnotations(sub),
              ]),
            ),
          ];
        }
        if (!SUBSCHEMAS.has(keyword)) return [keyword, value];
        return [
          keyword,
          Array.isArray(value)
            ? value.map(item => withoutAnnotations(item))
            : withoutAnnotations(value),
        ];
      }),
  );
};

/**
 * A module exporting `name`: the schema at `schemaPath` without its
 * annotations. The validator and the verify page read it, so a bundle carries
 * the rules without the prose.
 */
export const validationSchema = (
  packageDir: string,
  schemaPath: string,
  name: string,
): string => {
  const schema: unknown = JSON.parse(
    readFileSync(join(packageDir, schemaPath), "utf8"),
  );
  if (!isObject(schema)) throw new Error(`${schemaPath} is not an object`);
  const body = JSON.stringify(withoutAnnotations(schema), null, 2);
  return `${BANNER(schemaPath)}\n/**\n * The schema without its annotations (\`title\`, \`description\`, \`$comment\`,\n * \`examples\`), which never change a validation's result.\n */\nexport const ${name}: Readonly<Record<string, unknown>> = ${body};\n`;
};
