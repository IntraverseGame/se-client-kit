import { EVIDENCE_INDEX_KEY } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { evidenceStorageOf } from "./evidence-storage.ts";

describe("the evidence store's storage (W-85)", () => {
  it("is the platform's storage when it can be read", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
    expect(evidenceStorageOf(() => storage)).toBe(storage);
  });

  it.each([
    [
      "access throws",
      () => {
        throw new DOMException("blocked", "SecurityError");
      },
    ],
    [
      "a read throws",
      () => ({
        getItem: (key: string) => {
          throw new Error(key);
        },
        setItem: () => {},
        removeItem: () => {},
      }),
    ],
  ])("falls back to memory when %s", (_name, read) => {
    const storage = evidenceStorageOf(read);
    storage.setItem(EVIDENCE_INDEX_KEY, "[]");
    expect(storage.getItem(EVIDENCE_INDEX_KEY)).toBe("[]");
  });
});
