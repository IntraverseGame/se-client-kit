// The field readers of the session configuration (internal): addresses and
// counts, each read from untrusted parsed JSON.

import type { Address } from "@intraverse/se-client-signing";

const ADDRESS = /^0x[0-9a-fA-F]{40}$/u;
const ZERO_ADDRESS = /^0x0{40}$/u;

export const isRecord = (
  value: unknown,
): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const own = (
  record: Readonly<Record<string, unknown>>,
  key: string,
): unknown => (Object.hasOwn(record, key) ? record[key] : undefined);

export const readAddress = (value: unknown): Address | undefined =>
  typeof value === "string" && ADDRESS.test(value) && !ZERO_ADDRESS.test(value)
    ? (value.toLowerCase() as Address)
    : undefined;

export const isCount = (value: unknown, minimum: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
