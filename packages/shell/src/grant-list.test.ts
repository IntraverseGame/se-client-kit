// T-53 (W-74): the grant list's validator. The document's fields exactly; one
// bad grant, or one bad field, refuses the whole answer; the stake stays text
// and its display-only `normalized` is dropped.

import { describe, expect, it } from "vitest";

import { validateGrantPage } from "./grant-list.ts";

const stake = {
  value: "20",
  decimals: 2,
  unit: "EUR",
  normalized: 0.2,
  formatted: "€0.20",
};
const grant = {
  grantId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d",
  stake,
  usesRemaining: 2,
  usesTotal: 3,
  expiresAt: "2026-12-01T00:00:00Z",
};
const second = {
  ...grant,
  grantId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0e",
  expiresAt: "2026-12-02T00:00:00+01:00",
};

describe("validateGrantPage", () => {
  it("keeps the grants in order, the stake as text, and drops `normalized`", () => {
    expect(validateGrantPage({ grants: [grant, second] })?.grants).toEqual([
      {
        ...grant,
        stake: { value: "20", decimals: 2, unit: "EUR", formatted: "€0.20" },
      },
      {
        ...second,
        stake: { value: "20", decimals: 2, unit: "EUR", formatted: "€0.20" },
      },
    ]);
  });

  it("takes an empty list, and the next page token as it came (absent on the last page)", () => {
    const last = validateGrantPage({ grants: [] });
    expect(last).toEqual({ grants: [] });
    expect(last).not.toHaveProperty("nextPageToken");
    const token = "a+/=&é😀 ".repeat(56);
    expect(validateGrantPage({ grants: [], nextPageToken: token })).toEqual({
      grants: [],
      nextPageToken: token,
    });
  });

  it("counts the token's length in characters, as the document does: 512 code points pass, 513 do not", () => {
    const token = "😀".repeat(512);
    expect(token).toHaveLength(1024);
    expect(validateGrantPage({ grants: [], nextPageToken: token })).toEqual({
      grants: [],
      nextPageToken: token,
    });
    expect(
      validateGrantPage({ grants: [], nextPageToken: "😀".repeat(513) }),
    ).toBeUndefined();
  });

  it("keeps a stake above 2^53 as the string it came as", () => {
    const big =
      "115792089237316195423570985008687907853269984665640564039457584007913129639935";
    const grants = validateGrantPage({
      grants: [{ ...grant, stake: { ...stake, value: big } }],
    });
    expect(grants?.grants[0]?.stake.value).toBe(big);
  });

  const refused: readonly (readonly [string, unknown])[] = [
    ["not an object", []],
    ["no grants", {}],
    ["grants not an array", { grants: {} }],
    ["an extra field", { grants: [], extra: 1 }],
    ["an empty page token", { grants: [], nextPageToken: "" }],
    ["a page token that is not text", { grants: [], nextPageToken: 1 }],
    [
      "a page token over 512 characters",
      { grants: [], nextPageToken: "t".repeat(513) },
    ],
    [
      "a page token with a lone surrogate",
      { grants: [], nextPageToken: "t\uD800" },
    ],
    ["a grant that is not an object", { grants: [null] }],
    ["a grant with an extra field", { grants: [{ ...grant, extra: 1 }] }],
    [
      "a grant with a field missing",
      { grants: [{ ...grant, usesTotal: undefined }] },
    ],
    [
      "a grantId in uppercase",
      { grants: [{ ...grant, grantId: grant.grantId.toUpperCase() }] },
    ],
    [
      "a grantId that is not a UUIDv7",
      {
        grants: [{ ...grant, grantId: "01927c5e-8b3a-4f21-9c4d-5e6f7a8b9c0d" }],
      },
    ],
    ["usesRemaining below 1", { grants: [{ ...grant, usesRemaining: 0 }] }],
    ["usesRemaining not whole", { grants: [{ ...grant, usesRemaining: 1.5 }] }],
    ["usesTotal below 1", { grants: [{ ...grant, usesTotal: 0 }] }],
    ["usesTotal as text", { grants: [{ ...grant, usesTotal: "3" }] }],
    [
      "an expiresAt without a zone",
      { grants: [{ ...grant, expiresAt: "2026-12-01T00:00:00" }] },
    ],
    [
      "an expiresAt that is not a time",
      { grants: [{ ...grant, expiresAt: "soon" }] },
    ],
    ["a stake that is not an object", { grants: [{ ...grant, stake: "20" }] }],
    [
      "a stake with no normalized",
      { grants: [{ ...grant, stake: { ...stake, normalized: undefined } }] },
    ],
    [
      "a stake with an extra field",
      { grants: [{ ...grant, stake: { ...stake, extra: 1 } }] },
    ],
    [
      "a stake value as a number",
      { grants: [{ ...grant, stake: { ...stake, value: 20 } }] },
    ],
    [
      "a stake value with a leading zero",
      { grants: [{ ...grant, stake: { ...stake, value: "020" } }] },
    ],
    [
      "a stake value with a sign",
      { grants: [{ ...grant, stake: { ...stake, value: "-1" } }] },
    ],
    [
      "a stake above 2^256 - 1",
      {
        grants: [{ ...grant, stake: { ...stake, value: "9".repeat(78) } }],
      },
    ],
    [
      "decimals above 77",
      { grants: [{ ...grant, stake: { ...stake, decimals: 78 } }] },
    ],
    [
      "decimals not whole",
      { grants: [{ ...grant, stake: { ...stake, decimals: 1.5 } }] },
    ],
    [
      "a unit in lowercase",
      { grants: [{ ...grant, stake: { ...stake, unit: "eur" } }] },
    ],
    [
      "an empty formatted",
      { grants: [{ ...grant, stake: { ...stake, formatted: "" } }] },
    ],
    [
      "a formatted over 64 characters",
      {
        grants: [{ ...grant, stake: { ...stake, formatted: "x".repeat(65) } }],
      },
    ],
  ];

  it.each(refused)("refuses the whole answer for %s", (_name, body) => {
    expect(validateGrantPage(body)).toBeUndefined();
  });

  it("refuses the whole answer when only one grant is bad", () => {
    expect(
      validateGrantPage({ grants: [grant, { ...second, usesRemaining: 0 }] }),
    ).toBeUndefined();
  });
});
