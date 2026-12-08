// The link to the verify page after a round ends (W-39): the environment
// configuration's `verifyBaseUrl` with one trailing `/` removed if present,
// then `/rounds/` and the round id (specs/verify-page.md, V-1). The round id is
// the validated Snapshot's `roundId`, canonical UUIDv7 text, so it needs no
// escaping. The round id is also shown beside the link with a control to copy
// it.

/**
 * The verify page URL for a round: `<verifyBaseUrl>/rounds/{roundId}`, with the
 * round's evidence in the URL fragment when there is some (W-98): a browser
 * never sends a fragment to a server.
 */
export const verifyUrlFor = (
  verifyBaseUrl: string,
  roundId: string,
  fragment?: string,
): string => {
  const base = verifyBaseUrl.endsWith("/")
    ? verifyBaseUrl.slice(0, -1)
    : verifyBaseUrl;
  return `${base}/rounds/${roundId}${fragment === undefined ? "" : `#${fragment}`}`;
};

/**
 * The evidence download (W-27, W-98): a file with the fragment's content,
 * written from the browser on the player's click and sent nowhere.
 */
export const downloadEvidence = (
  doc: Document,
  roundId: string,
  fragment: string,
): void => {
  const url = URL.createObjectURL(new Blob([fragment], { type: "text/plain" }));
  const link = doc.createElement("a");
  link.href = url;
  link.download = `se-evidence-${roundId}.txt`;
  doc.body.append(link);
  link.click();
  link.remove();
  // After the click has taken the URL (a revoke at once can cancel the save).
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
};
