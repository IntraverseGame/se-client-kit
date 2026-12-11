// The Wrapper's page loads its JavaScript as one module script with SRI
// (specs/client-kit.md, How the Wrapper reaches the SuperEngine origin). There
// is one script because, in Firefox and WebKit, the entry's `import` of a split
// chunk fetches it again without the chunk tag's integrity, so a chunk with
// changed bytes would run; `modulepreload` and import-map integrity do not
// reach Safari 16 (decided by the human, 2026-12-11). An entry with changed
// bytes stops at its tag's integrity check and never runs.

import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

import { expect, test } from "./harness/fixtures.ts";
import { WRAPPER_DIST, WRAPPER_ORIGIN } from "./harness/origins.ts";
import { launch, statusHeading, TEXT } from "./harness/wrapper-page.ts";

const SRI = /^sha256-[A-Za-z0-9+/]{43}=$/u;

test.describe("the Wrapper page's scripts", () => {
  test("are one module script with integrity", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    const scripts = await page.locator("script").evaluateAll(elements =>
      elements.map(element => ({
        type: element.getAttribute("type"),
        src: element.getAttribute("src") ?? "",
        integrity: element.getAttribute("integrity") ?? "",
      })),
    );
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.type).toBe("module");
    expect(scripts[0]?.src).toMatch(/^\/assets\/index-[\w-]+\.js$/u);
    expect(scripts[0]?.integrity).toMatch(SRI);
  });

  test("stop at an entry with changed bytes, which never runs", async ({
    page,
    context,
    fakePlayApi,
  }) => {
    // The static origin serves the bundle's file; this route serves other bytes.
    await context.route(`${WRAPPER_ORIGIN}/assets/index-*.js`, route => {
      const file = join(
        WRAPPER_DIST,
        "assets",
        basename(new URL(route.request().url()).pathname),
      );
      return route.fulfill({
        status: 200,
        contentType: "text/javascript",
        body: `${readFileSync(file, "utf8")}\n// changed\n`,
      });
    });
    const errors: string[] = [];
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text());
    });
    await launch(page, fakePlayApi);
    // `launch` waits for `load`, after every module script ran or failed. The
    // entry takes the launch code out of the fragment as it starts, so a
    // fragment still there means it never ran.
    expect(new URL(page.url()).hash).not.toBe("");
    await expect(page.locator("#app")).toBeEmpty();
    expect(fakePlayApi.served).toEqual([]);
    expect(errors.some(text => /integrity/iu.test(text))).toBe(true);
  });
});
