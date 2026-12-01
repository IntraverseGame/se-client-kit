// Text from the network shown as the player's eyes see it (specs/verify-page.md,
// V-14 and Security): the verify API's strings (a notice, a signed action's
// text, a mode, a check's detail) are text nodes, never markup, but a control
// or format character in them still changes how they read (a right-to-left
// override reorders what follows it; a line feed starts a fake row). Each
// Unicode control (Cc) and format (Cf, which holds every bidi control and
// the zero-width ones) character is written as its code point instead,
// `[U+202E]`, so it is visible and never acts.

/** Controls (Cc) and format characters (Cf), each one code point. */
const INVISIBLE = /[\p{Cc}\p{Cf}]/gu;

const LINE_FEED = "\n";

/**
 * `text` with each Cc and Cf character replaced by `[U+XXXX]` (at least four
 * hex digits). `keepLineFeed` leaves U+000A as it is, for a text shown with its
 * lines (the key delegation's notice); every other control still escapes.
 */
export const visibleText = (
  text: string,
  { keepLineFeed = false }: { readonly keepLineFeed?: boolean } = {},
): string =>
  text.replaceAll(INVISIBLE, character => {
    if (keepLineFeed && character === LINE_FEED) return character;
    const code = character.codePointAt(0) ?? 0;
    return `[U+${code.toString(16).toUpperCase().padStart(4, "0")}]`;
  });
