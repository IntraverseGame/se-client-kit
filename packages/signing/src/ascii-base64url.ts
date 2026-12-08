// The evidence fragment's text coding: ASCII JSON in base64url. The JSON writes
// every character outside printable ASCII as `\uXXXX`, so its bytes are its
// code points, and neither a UTF-8 codec nor a platform base64 is needed.

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const SURROGATE_OFFSET = 0x10000;
const HIGH_SURROGATE = 0xd800;
const LOW_SURROGATE = 0xdc00;
const TEN_BITS = 0x3ff;

const unit = (value: number): string =>
  `\\u${value.toString(16).padStart(4, "0")}`;

/** `JSON.stringify(value)` with every non-printable-ASCII code point escaped. */
export const asciiJson = (value: unknown): string => {
  let out = "";
  for (const char of JSON.stringify(value)) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x20 && code <= 0x7e) {
      out += char;
    } else if (code >= SURROGATE_OFFSET) {
      const rest = code - SURROGATE_OFFSET;
      out += unit(HIGH_SURROGATE + (rest >> 10));
      out += unit(LOW_SURROGATE + (rest & TEN_BITS));
    } else {
      out += unit(code);
    }
  }
  return out;
};

/** Base64url, no padding, of ASCII text. */
export const toBase64url = (ascii: string): string => {
  let out = "";
  for (let i = 0; i < ascii.length; i += 3) {
    const n =
      ((ascii.codePointAt(i) ?? 0) << 16) |
      ((ascii.codePointAt(i + 1) ?? 0) << 8) |
      (ascii.codePointAt(i + 2) ?? 0);
    const chars = Math.min(4, ascii.length - i + 1);
    for (let k = 0; k < chars; k += 1) {
      out += ALPHABET.charAt((n >> (18 - 6 * k)) & 63);
    }
  }
  return out;
};

/** The ASCII text of base64url, or `undefined` unless it is canonical ASCII. */
export const fromBase64url = (text: string): string | undefined => {
  if (text.length % 4 === 1) return undefined;
  let out = "";
  let bits = 0;
  let width = 0;
  for (const char of text) {
    const value = ALPHABET.indexOf(char);
    if (value < 0) return undefined;
    bits = (bits << 6) | value;
    width += 6;
    if (width >= 8) {
      width -= 8;
      const byte = (bits >> width) & 255;
      // Not ASCII: not something `build` wrote.
      if (byte > 127) return undefined;
      out += String.fromCodePoint(byte);
    }
  }
  // Leftover bits must be zero, so one text has one reading.
  return (bits & ((1 << width) - 1)) === 0 ? out : undefined;
};
