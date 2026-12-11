// The Wrapper's page loads its JavaScript as module scripts, each with SRI
// (specs/client-kit.md, How the Wrapper reaches the SuperEngine origin): the
// `crypto` chunk (noble's curves and hashes, and `signing`) has a script tag of
// its own, before the entry's, so the entry's `import` of it takes the module
// the browser fetched under that tag's integrity. A `crypto` chunk with
// changed bytes stops the page: it is never fetched again without integrity,
// so the entry never runs.

import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

import { expect, test } from "./harness/fixtures.ts";
import { WRAPPER_DIST, WRAPPER_ORIGIN } from "./harness/origins.ts";
import { launch, statusHeading, TEXT } from "./harness/wrapper-page.ts";

const SRI = /^sha256-[A-Za-z0-9+/]{43}=$/u;

test.describe("the Wrapper page's scripts", () => {
  test("are module scripts with integrity, the crypto chunk's before the entry's", async ({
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
    expect(scripts.map(({ type }) => type)).toEqual(["module", "module"]);
    expect(
      scripts.map(
        ({ src }) => /^\/assets\/([a-z]+)-[\w-]+\.js$/u.exec(src)?.[1],
      ),
    ).toEqual(["crypto", "index"]);
    for (const { integrity } of scripts) expect(integrity).toMatch(SRI);
  });

  test("stop at a crypto chunk with changed bytes, before the entry runs", async ({
    page,
    context,
    fakePlayApi,
  }) => {
    // The static origin serves the bundle's file; this route serves other bytes.
    await context.route(`${WRAPPER_ORIGIN}/assets/crypto-*.js`, route => {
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
