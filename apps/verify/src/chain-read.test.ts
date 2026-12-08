// The one JSON-RPC call the page makes (the contract record's `eth_call`): sent
// without credentials, cache, referrer, or redirect; only an HTTP 200 within
// the size cap is an answer; the caller's abort signal ends the request and
// rejects with an `AbortError`, apart from the timeout, which is "no answer".

import { describe, expect, it, vi } from "vitest";

import { fake } from "./chain-read-fake.ts";
import { call, RPC_TIMEOUT_MS } from "./chain-read.ts";

const URL_A = "https://rpc.example/";

describe("call", () => {
  it("returns the result, sent with no credentials, cache, referrer, or redirect, and fetch unbound", async () => {
    const f = fake({ [URL_A]: { result: "0x1" } });
    expect(await call(f.deps, URL_A, "eth_call", [])).toBe("0x1");
    expect(f.inits[0]).toMatchObject({
      method: "POST",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    expect(f.delays).toEqual([RPC_TIMEOUT_MS]);
  });

  it.each([
    ["a 201 status", { status: 201 }],
    ["a body past the size cap", { oversize: true }],
    ["a timeout", { hang: true }],
  ])("treats %s as no answer", async (_, behavior) => {
    const f = fake({ [URL_A]: { result: "0x1", ...behavior } });
    expect(await call(f.deps, URL_A, "eth_call", [])).toBeUndefined();
  });

  it("ends the request in flight and rejects with an AbortError when the caller aborts", async () => {
    const f = fake({ [URL_A]: { park: true } });
    const controller = new AbortController();
    const read = call(f.deps, URL_A, "eth_call", [], controller.signal);
    expect(f.signals[0]?.aborted).toBe(false);
    controller.abort();
    await expect(read).rejects.toMatchObject({ name: "AbortError" });
    expect(f.signals[0]?.aborted).toBe(true);
  });

  it("sends nothing when the signal is already aborted", async () => {
    const f = fake({});
    const controller = new AbortController();
    controller.abort();
    await expect(
      call(f.deps, URL_A, "eth_call", [], controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(f.requests).toHaveLength(0);
  });

  it.each([
    ["a resolved call", {}],
    ["a failed call", { status: 500 }],
    ["a timed-out call", { hang: true }],
  ])("leaves no listener on the caller's signal after %s", async (_name, b) => {
    const f = fake({ [URL_A]: b });
    const controller = new AbortController();
    const add = vi.spyOn(controller.signal, "addEventListener");
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    await call(f.deps, URL_A, "eth_call", [], controller.signal);
    expect(add).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(add.mock.calls.length);
  });

  it("leaves no listener on the caller's signal after an abort", async () => {
    const f = fake({ [URL_A]: { park: true } });
    const controller = new AbortController();
    const add = vi.spyOn(controller.signal, "addEventListener");
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    const read = call(f.deps, URL_A, "eth_call", [], controller.signal);
    controller.abort();
    await expect(read).rejects.toMatchObject({ name: "AbortError" });
    expect(remove).toHaveBeenCalledTimes(add.mock.calls.length);
  });
});
