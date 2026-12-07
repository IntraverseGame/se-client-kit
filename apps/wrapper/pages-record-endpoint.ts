// `recordEndpoint` in `PAGES_CHAIN_PINS` (V-40; the verifier's field only: the
// Wrapper's validator refuses it, so it is written after that validation, as
// `earlierPins` is). Optional: a secret without it still builds. The
// verifier's validator reads it too; this checks only what the headers step
// and the page would refuse later, so the job fails first.

/** The issues of the field's value, none when it is absent. */
export const recordEndpointIssues = (value: unknown): string[] => {
  if (value === undefined) return [];
  const bad = ["PAGES_CHAIN_PINS: recordEndpoint is not a { url, chainId }"];
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return bad;
  }
  const keys = Object.keys(value).toSorted();
  const { url, chainId } = value as Record<string, unknown>;
  if (keys.join() !== "chainId,url" || typeof url !== "string") return bad;
  if (!Number.isSafeInteger(chainId) || (chainId as number) < 1) return bad;
  if (!URL.canParse(url)) return bad;
  const parsed = new URL(url);
  const plain =
    parsed.username === "" && parsed.password === "" && !/[?#]/u.test(url);
  const canonical = parsed.href === url || parsed.href === `${url}/`;
  return parsed.protocol === "https:" && plain && canonical ? [] : bad;
};
