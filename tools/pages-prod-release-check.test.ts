import { rmSync } from "node:fs";

import { afterEach, describe, expect, it } from "vitest";

import {
  directories,
  type Outcome,
  runWith,
  SHA,
} from "./fixtures/prod-step-run.ts";
import { prod, stepRun } from "./release-workflow-lines.ts";

// The production deploy's `release-check` job (.github/workflows/pages-prod.yml;
// ADR-009, decision 3 and the amendment note of 2026-11-30), run as Actions
// runs it (tools/fixtures/workflow-step.ts) with stub `gh` and `git`: it refuses
// a dispatch while a release run is not completed (the release always wins),
// refuses a dispatch of a prerelease, of a tag that is not a published release,
// and of one older than the latest published release (a rollback is a Pages
// rollback), and resolves the tag's commit.

const TAG = "@intraverse/se-client-wrapper@1.0.0";
const REF = `refs/tags/${TAG}`;

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("release-check", () => {
  const script = stepRun("release-check", "Check the release", prod);

  // `gh api .../runs?status=<s>&per_page=1 --jq .total_count`: the count of
  // runs in status <s>, from the file `runs-<s>` (0 when missing); and
  // `gh release list ...`: the file `published`, one tag per line (the
  // published, stable releases of every package).
  const GH = `#!/bin/sh
set -eu
echo "gh $*" >> "$STUB_DIR/calls"
[ -e "$STUB_DIR/gh-error" ] && { echo "HTTP 502" >&2; exit 1; }
case "$1 $2" in
  "api repos/$GITHUB_REPOSITORY/actions/workflows/release.yml/runs?status="*"&per_page=1")
    [ "$3" = --jq ] && [ "$4" = .total_count ] || exit 2
    status="\${2#*status=}"; status="\${status%%&*}"
    if [ -e "$STUB_DIR/runs-$status" ]; then cat "$STUB_DIR/runs-$status"; else echo 0; fi ;;
  "release list")
    [ -e "$STUB_DIR/release-list-error" ] && { echo "HTTP 502" >&2; exit 1; }
    [ "$*" = "release list --repo $GITHUB_REPOSITORY --limit 1000 --exclude-drafts --exclude-pre-releases --json tagName --jq .[].tagName" ] || { echo "unexpected call: $*" >&2; exit 2; }
    cat "$STUB_DIR/published" ;;
  *) echo "unexpected call: $*" >&2; exit 2 ;;
esac
`;
  // `git ls-remote --tags <url> <pattern>...`: the lines of the file `refs`
  // whose `/<ref>` ends with `/<pattern>` for one of the patterns, as git
  // matches them, so a peeled `<ref>^{}` line only when `<ref>^{}` is asked for.
  const GIT = `#!/bin/sh
set -eu
echo "git $*" >> "$STUB_DIR/calls"
while [ "$1" != --tags ]; do shift; done
shift 2
touch "$STUB_DIR/refs"
awk -v patterns="$*" 'BEGIN { n = split(patterns, p, " ") }
  n == 0 { print; next }
  { r = "/" $2
    for (i = 1; i <= n; i++) { t = "/" p[i]
      if (length(r) >= length(t) && substr(r, length(r) - length(t) + 1) == t) { print; next } } }' "$STUB_DIR/refs"
`;

  const check = (
    options: {
      readonly event?: string;
      readonly tag?: string;
      readonly refs?: string;
      readonly runs?: Readonly<Record<string, string>>;
      readonly ghError?: boolean;
      /** The published releases' tags; the default is the tag alone. */
      readonly published?: readonly string[];
      readonly releaseListError?: boolean;
    } = {},
  ): Outcome => {
    const tag = options.tag ?? TAG;
    return runWith(
      script,
      { gh: GH, git: GIT },
      {
        refs: options.refs ?? `${SHA}\trefs/tags/${tag}\n`,
        published: `${(options.published ?? [tag]).join("\n")}\n`,
        ...Object.fromEntries(
          Object.entries(options.runs ?? {}).map(([status, count]) => [
            `runs-${status}`,
            `${count}\n`,
          ]),
        ),
        ...(options.ghError === true ? { "gh-error": "" } : {}),
        ...(options.releaseListError === true
          ? { "release-list-error": "" }
          : {}),
      },
      {
        EVENT_NAME: options.event ?? "workflow_dispatch",
        RELEASE_TAG: tag,
        GH_TOKEN: "unused",
      },
    );
  };

  it("goes on for a dispatch while no release run is open, with the tag's commit", () => {
    const outcome = check();
    expect(outcome.status).toBe(0);
    expect(outcome.result).toBe(`tag=${TAG}\ncommit=${SHA}\n`);
    expect(
      outcome.calls.split("\n").filter(line => line.startsWith("gh ")),
    ).toHaveLength(6);
  });

  it.each(["requested", "queued", "pending", "waiting", "in_progress"])(
    "refuses a dispatch while a release run is %s",
    status => {
      const outcome = check({ runs: { [status]: "1" } });
      expect(outcome.status).toBe(1);
      expect(outcome.output).toContain(`A release run is ${status}`);
      expect(outcome.output).toContain("the release always wins");
      expect(outcome.result).toBe("");
    },
  );

  it("fails on an API error instead of reading it as no release run", () => {
    const outcome = check({ ghError: true });
    expect(outcome.status).not.toBe(0);
    expect(outcome.result).toBe("");
  });

  it("never asks about release runs when the release itself calls it", () => {
    const outcome = check({ event: "push", runs: { in_progress: "1" } });
    expect(outcome.status).toBe(0);
    expect(outcome.calls).not.toContain("gh ");
  });

  it("refuses, when the release calls it, a tag that is not on the run's commit", () => {
    const outcome = check({
      event: "push",
      refs: `${"b".repeat(40)}\t${REF}\n`,
    });
    expect(outcome.status).toBe(1);
    expect(outcome.output).toContain("is not on this run's commit");
  });

  it("takes an annotated tag's commit, not the tag object", () => {
    const outcome = check({
      refs: `${"c".repeat(40)}\t${REF}\n${SHA}\t${REF}^{}\n`,
    });
    expect(outcome.result).toBe(`tag=${TAG}\ncommit=${SHA}\n`);
  });

  it("refuses a tag that does not exist, or exists only under another name", () => {
    for (const refs of ["", `${SHA}\trefs/tags/x/${REF}\n`]) {
      const outcome = check({ refs });
      expect(outcome.status).toBe(1);
      expect(outcome.output).toContain(`No tag ${TAG}.`);
    }
  });

  it.each([
    "@intraverse/se-client-shell@1.0.0",
    "@intraverse/se-client-wrapper@1.0",
    "@intraverse/se-client-wrapper@1.0.0 --repo x",
    "v1.0.0",
  ])("refuses %s, which is not a Wrapper release tag", tag => {
    const outcome = check({ tag });
    expect(outcome.status).toBe(1);
    expect(outcome.output).toContain("Not a Wrapper release tag");
    expect(outcome.calls).toBe("");
  });

  describe("a dispatch's guards", () => {
    const WRAPPER = "@intraverse/se-client-wrapper";

    it.each([
      `${WRAPPER}@1.0.0-rc.1`,
      `${WRAPPER}@1.0.0-0`,
      `${WRAPPER}@2.0.0+build`,
    ])(
      "refuses the prerelease or non-stable tag %s before asking anything",
      tag => {
        const outcome = check({ tag });
        expect(outcome.status).toBe(1);
        expect(outcome.output).toMatch(
          /(?:A dispatch deploys a stable release only|Not a Wrapper release tag)/u,
        );
        expect(outcome.result).toBe("");
        expect(outcome.calls).toBe("");
      },
    );

    it("leaves the release's own call free to deploy a prerelease", () => {
      const tag = `${WRAPPER}@1.0.0-rc.1`;
      const outcome = check({ event: "push", tag });
      expect(outcome.status).toBe(0);
      expect(outcome.result).toBe(`tag=${tag}\ncommit=${SHA}\n`);
      expect(outcome.calls).not.toContain("gh ");
    });

    it("refuses a tag that is not a published release, and an empty list", () => {
      for (const published of [[`${WRAPPER}@1.0.1`], []]) {
        const outcome = check({ published });
        expect(outcome.status).toBe(1);
        expect(outcome.output).toContain(`${TAG} is not a published release.`);
        expect(outcome.result).toBe("");
      }
    });

    it("refuses a tag older than the latest published release, and goes on for the latest and for a rollforward", () => {
      const published = [`${WRAPPER}@1.2.0`, TAG, `${WRAPPER}@1.1.5`];
      const older = check({ published });
      expect(older.status).toBe(1);
      expect(older.output).toContain(
        `${TAG} is older than the latest published release, 1.2.0: a dispatch never rolls back`,
      );
      expect(older.result).toBe("");
      const latest = `${WRAPPER}@1.2.0`;
      expect(check({ published, tag: latest }).status).toBe(0);
    });

    it("compares each part as a number, not as text", () => {
      const published = [`${WRAPPER}@1.9.0`, `${WRAPPER}@1.10.0`];
      expect(check({ published, tag: `${WRAPPER}@1.9.0` }).status).toBe(1);
      expect(check({ published, tag: `${WRAPPER}@1.10.0` }).status).toBe(0);
      const parts = [`${WRAPPER}@2.0.0`, `${WRAPPER}@10.0.0`];
      expect(check({ published: parts, tag: `${WRAPPER}@2.0.0` }).status).toBe(
        1,
      );
    });

    it("reads only the Wrapper's stable releases as the latest", () => {
      const outcome = check({
        published: [
          "@intraverse/se-client-shell@9.0.0",
          `${WRAPPER}@3.0.0-rc.1`,
          "v7.0.0",
          TAG,
        ],
      });
      expect(outcome.status).toBe(0);
      expect(outcome.result).toBe(`tag=${TAG}\ncommit=${SHA}\n`);
    });

    it("fails on an error listing the releases instead of reading it as no newer release", () => {
      const outcome = check({ releaseListError: true });
      expect(outcome.status).not.toBe(0);
      expect(outcome.result).toBe("");
    });
  });
});
