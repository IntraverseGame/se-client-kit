// The walk that drops a schema's annotations (contracts-validation-schema.ts):
// it reaches every schema inside the schema, and drops nothing else.

import { describe, expect, it } from "vitest";

import { withoutAnnotations } from "./contracts-validation-schema.ts";

describe("withoutAnnotations", () => {
  const prose = {
    title: "a title",
    description: "a description",
    $comment: "a comment",
    examples: ["an example"],
  };

  it("drops the annotations of the schema and of every schema inside it", () => {
    expect(
      withoutAnnotations({
        ...prose,
        $schema: "https://json-schema.org/draft/2020-12/schema",
        $defs: { Id: { ...prose, type: "string", pattern: "^[a-z]+$" } },
        type: "object",
        properties: { id: { ...prose, $ref: "#/$defs/Id" } },
        patternProperties: { "^x-": { ...prose, type: "string" } },
        additionalProperties: { ...prose, type: "number" },
        unevaluatedProperties: false,
        allOf: [{ ...prose, required: ["id"] }],
        anyOf: [{ ...prose, minProperties: 1 }],
        oneOf: [{ ...prose, maxProperties: 9, not: { ...prose } }],
        items: { ...prose, type: "string" },
        prefixItems: [{ ...prose, type: "integer" }],
      }),
    ).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $defs: { Id: { type: "string", pattern: "^[a-z]+$" } },
      type: "object",
      properties: { id: { $ref: "#/$defs/Id" } },
      patternProperties: { "^x-": { type: "string" } },
      additionalProperties: { type: "number" },
      unevaluatedProperties: false,
      allOf: [{ required: ["id"] }],
      anyOf: [{ minProperties: 1 }],
      oneOf: [{ maxProperties: 9, not: {} }],
      items: { type: "string" },
      prefixItems: [{ type: "integer" }],
    });
  });

  // From text: an object literal with a `then` key is a thenable, which the
  // lint refuses.
  it("drops them inside if, then, and else", () => {
    const conditional: unknown = JSON.parse(
      '{"if":{"title":"t","required":["id"]},"then":{"description":"d","minProperties":1},"else":{"$comment":"c","not":{"examples":[1],"type":"null"}}}',
    );
    expect(JSON.stringify(withoutAnnotations(conditional))).toBe(
      '{"if":{"required":["id"]},"then":{"minProperties":1},"else":{"not":{"type":"null"}}}',
    );
  });

  it("keeps names and data that are spelled like annotations", () => {
    expect(
      withoutAnnotations({
        properties: {
          title: { type: "string" },
          description: { $comment: "a comment", type: "string" },
        },
        required: ["title", "description"],
        const: { title: "data", $comment: "data" },
        enum: [{ description: "data" }],
        default: { examples: ["data"] },
      }),
    ).toEqual({
      properties: {
        title: { type: "string" },
        description: { type: "string" },
      },
      required: ["title", "description"],
      const: { title: "data", $comment: "data" },
      enum: [{ description: "data" }],
      default: { examples: ["data"] },
    });
  });

  // The evaluator runs a schema object's keywords in order, which orders the
  // issues it reports.
  it("keeps the members it keeps in their order", () => {
    const kept = withoutAnnotations({
      type: "object",
      title: "a title",
      required: ["id"],
      description: "a description",
      not: { required: ["kind"] },
    });
    expect(JSON.stringify(kept)).toBe(
      '{"type":"object","required":["id"],"not":{"required":["kind"]}}',
    );
  });
});
