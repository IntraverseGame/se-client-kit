// V-14 and Security: control (Cc) and format (Cf) characters in text from the
// verify API are written as visible code points, so they never act.

import { describe, expect, it } from "vitest";

import { visibleText } from "./display-text.ts";

describe("visibleText", () => {
  it("leaves ordinary text, accents, and emoji as they are", () => {
    expect(visibleText("pick row 0 tile 1, café, 🎲")).toBe(
      "pick row 0 tile 1, café, 🎲",
    );
  });

  it.each([
    ["a right-to-left override", "\u202Eabc", "[U+202E]abc"],
    ["a right-to-left isolate", "a\u2067b", "a[U+2067]b"],
    ["a zero-width space", "a\u200Bb", "a[U+200B]b"],
    ["a byte order mark", "\uFEFFa", "[U+FEFF]a"],
    ["a soft hyphen", "a\u00ADb", "a[U+00AD]b"],
    ["a tag character", "a\u{E0041}b", "a[U+E0041]b"],
    ["a NUL", "a\u0000b", "a[U+0000]b"],
    ["an escape", "a\u001Bb", "a[U+001B]b"],
    ["a C1 control", "a\u0085b", "a[U+0085]b"],
    ["a line feed", "a\nb", "a[U+000A]b"],
    ["a carriage return", "a\rb", "a[U+000D]b"],
    ["a tab", "a\tb", "a[U+0009]b"],
  ])("escapes %s", (_, text, escaped) => {
    expect(visibleText(text)).toBe(escaped);
  });

  it("escapes every occurrence", () => {
    expect(visibleText("\u202E\u202E")).toBe("[U+202E][U+202E]");
  });

  it("keeps line feeds, and only them, when asked", () => {
    expect(visibleText("a\nb\r\u202Ec", { keepLineFeed: true })).toBe(
      "a\nb[U+000D][U+202E]c",
    );
  });
});
