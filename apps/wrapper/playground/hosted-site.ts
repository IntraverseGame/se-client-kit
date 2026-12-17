// The hosted playground's Pages site files (RFC-013 D3): its `_headers` and
// `_redirects`, written into `pnpm build:playground`'s output. Its policy is
// as strict as the Wrapper's: no inline script or style, Trusted Types, no
// connection anywhere (there is no Play API), frames from this machine's
// loopback hosts only (a studio's `localhost` game), and framed by nobody.
// Its `Permissions-Policy` is the Wrapper's own, `payment=(self)` included for
// W-106's consumption of a press.

import {
  PERMISSIONS_POLICY,
  STRICT_TRANSPORT_SECURITY,
} from "../release-headers.ts";

/** Where the page is served: the same path as `pnpm dev:playground`'s. */
export const PLAYGROUND_PATH = "/playground/";

export const PLAYGROUND_CONTENT_SECURITY_POLICY: string = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'none'",
  "frame-src http://localhost:* http://127.0.0.1:*",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  // The options form reloads the page with its choices.
  "form-action 'self'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join("; ");

export const PLAYGROUND_HEADERS: Readonly<Record<string, string>> =
  Object.freeze({
    "Content-Security-Policy": PLAYGROUND_CONTENT_SECURITY_POLICY,
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Permissions-Policy": PERMISSIONS_POLICY,
    "Strict-Transport-Security": STRICT_TRANSPORT_SECURITY,
    "Cross-Origin-Opener-Policy": "same-origin",
  });

/** The Pages `_headers` file: every path gets the playground's headers. */
export const playgroundHeadersFile = (): string =>
  [
    "/*",
    ...Object.entries(PLAYGROUND_HEADERS).map(
      ([name, value]) => `  ${name}: ${value}`,
    ),
    "",
  ].join("\n");

/** The Pages `_redirects` file: the bare origin opens the playground. */
export const PLAYGROUND_REDIRECTS = `/ ${PLAYGROUND_PATH} 302\n`;
