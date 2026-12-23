// `recordRootRegistry` in `PAGES_CHAIN_PINS` (V-40, ADR-026): the verifier's
// field only, written after the Wrapper's validation as `recordEndpoint` is.
// The page reads the contract through `recordEndpoint`, so an address without
// one is a mistake the job refuses.

const ADDRESS = /^0x[0-9a-fA-F]{40}$/u;
const ZERO_ADDRESS = /^0x0{40}$/u;

/** The issues of the field's value, none when it is absent. */
export const recordRootRegistryIssues = (
  value: unknown,
  recordEndpoint: unknown,
): string[] => {
  if (value === undefined) return [];
  return [
    ...(typeof value === "string" &&
    ADDRESS.test(value) &&
    !ZERO_ADDRESS.test(value)
      ? []
      : ["PAGES_CHAIN_PINS: recordRootRegistry is not a non-zero address"]),
    ...(recordEndpoint === undefined
      ? ["PAGES_CHAIN_PINS: recordRootRegistry needs recordEndpoint"]
      : []),
  ];
};
