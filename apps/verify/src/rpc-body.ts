// The body of one JSON-RPC answer of the contract record read, read with a size cap
// (specs/verify-page.md, V-39 and Security): an endpoint is untrusted,
// and the page parses the whole body, so a body past the cap is no answer.

/**
 * The most bytes of an answer the page reads, 1 MiB: an answer is a chain id, a
 * block header without its transactions, or a slot's value, a few kilobytes.
 */
export const MAX_RPC_BODY_BYTES = 1_048_576;

/**
 * The answer's JSON, read from the body stream up to `MAX_RPC_BODY_BYTES`. It
 * throws on a declared or actual size past the cap and on a body that is not
 * JSON; the caller treats every throw as "no answer".
 */
export const readCappedJson = async (response: Response): Promise<unknown> => {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_RPC_BODY_BYTES || response.body === null) {
    await response.body?.cancel();
    throw new RangeError("The answer is larger than the cap, or empty.");
  }
  let size = 0;
  // The stream errors as soon as the bytes read pass the cap.
  const capped = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform: (chunk, controller) => {
        size += chunk.byteLength;
        if (size > MAX_RPC_BODY_BYTES) {
          controller.error(
            new RangeError("The answer is larger than the cap."),
          );
        } else {
          controller.enqueue(chunk);
        }
      },
    }),
  );
  return JSON.parse(await new Response(capped).text()) as unknown;
};
