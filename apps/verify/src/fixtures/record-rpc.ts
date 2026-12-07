// Test-only. A JSON-RPC endpoint and the answers of the registries (V-39).

export const word = (n: bigint | number): string =>
  BigInt(n).toString(16).padStart(64, "0");

/** The draw registry's answer: status, deadline, evidence hash. */
export const drawAnswer = (
  status: number,
  deadline: number,
  evidence: string,
) => `0x${word(status)}${word(deadline)}${evidence.slice(2)}`;

export const NONE = drawAnswer(0, 0, `0x${"00".repeat(32)}`);

export type Rpc = { readonly fetch: typeof fetch; readonly calls: unknown[] };
/** A JSON-RPC endpoint that answers every call with `result`. */
export const rpc = (result: unknown, status = 200): Rpc => {
  const calls: unknown[] = [];
  return {
    calls,
    fetch: ((_url: string, init?: RequestInit) => {
      calls.push({ url: String(_url), body: JSON.parse(String(init?.body)) });
      return Promise.resolve(
        new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), {
          status,
        }),
      );
    }) as unknown as typeof fetch,
  };
};

export const clock = { setTimeout: () => 0, clearTimeout: () => 0 };
export const RECEIVED = 1_795_773_600;
export const inside = (RECEIVED + 3600) * 1000;
export const after = (RECEIVED + 25 * 3600 + 1) * 1000;
