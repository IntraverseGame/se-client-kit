// The stub executables (`gh`, `git`, `npm`, `wrangler`) of the tests that run a
// workflow step's script with stubs first on PATH.
//
// Each distinct stub is written and made executable once, in a store, and every
// directory that needs it gets a hard link to that one file. The store lasts
// across test files and runs: it is a directory of the user in the temporary
// directory, so a link and the file are on one file system. Writing a new
// executable for each test, or for each test file, made these tests slow and
// then time out under load (#192): macOS assesses a new executable file on its
// first exec (measured at 140 to 560 ms on an idle machine, and seconds under
// the load of `pnpm check`, since one system daemon does it for every
// process), while a hard link is the same file and is not assessed again, in
// this run or the next. The stub is still run as itself, from PATH, as the step
// would run the real tool.
//
// A store file is named for the hash of its body and written whole before it
// appears (`linkSync` of a finished file), so a test file running at the same
// time never sees half of one, and a body that changes is a new file. It is
// read-only (0o555): every link is that one file, so a test that wrote a data
// file under a stub's name (`stubFiles`, `files`) would otherwise change the
// stub for every later test; the write fails instead. A stub's data goes in
// other files or in its environment, never in its body. The store directory is
// the user's alone (0o700) and is refused when another user owns it or group or others can reach it: on a Linux
// `/tmp` shared by several users it holds files the tests will run.

import { createHash, randomUUID } from "node:crypto";
import {
  chmodSync,
  existsSync,
  linkSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";

const { uid } = userInfo();
const STORE = join(tmpdir(), `se-client-kit-stubs-${String(uid)}`);

/**
 * Makes `directory` if it is missing, and refuses it unless it is this user's
 * alone: owned by them, and no access for group or others, since the tests run
 * the files in it.
 */
export const requirePrivateDirectory = (directory: string): void => {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const { uid: owner, mode } = statSync(directory);
  if (owner !== uid) {
    throw new Error(`${directory} is not owned by this user; remove it`);
  }
  if ((mode & 0o077) !== 0) {
    throw new Error(
      `${directory} is open to group or others (mode ${(mode & 0o777).toString(8)}); remove it`,
    );
  }
};

let checked = false;

/** The store, made on first use; refused if it is not this user's alone. */
const store = (): string => {
  if (!checked) {
    requirePrivateDirectory(STORE);
    checked = true;
  }
  return STORE;
};

/** Puts an executable `name` with the script `body` in `directory`. */
export const installStub = (
  directory: string,
  name: string,
  body: string,
): void => {
  const file = join(store(), createHash("sha256").update(body).digest("hex"));
  if (!existsSync(file)) {
    const aside = `${file}.${randomUUID()}`;
    try {
      writeFileSync(aside, body);
      chmodSync(aside, 0o555);
      // Another test file that stored this body first keeps its file.
      linkSync(aside, file);
    } catch (error: unknown) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "EEXIST"
      )) {
        throw error;
      }
    } finally {
      rmSync(aside, { force: true });
    }
  }
  linkSync(file, join(directory, name));
};
