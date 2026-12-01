// The inputs of the Pages configuration tool shared by the tests of its jobs
// (tools/pages-signer-config.test.ts, tools/pages-config-encrypt.test.ts). The
// hosts are reserved example names.

export const WRAPPER = "https://wrapper.example";
export const SIGNER = "https://signer.example-signer.test";

export const pins = (environment: string) => ({
  environment,
  runtimeSigner: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
  registryDomain: {
    chainId: 31337,
    verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
  },
  entropyChainKind: { base: "evm" },
  entropyChainId: { base: 8453 },
  minRpcQuorum: 2,
  tipLagMargin: { base: 2 },
});

export const INPUTS: Readonly<Record<string, string>> = {
  PAGES_WRAPPER_ORIGIN: WRAPPER,
  PAGES_VERIFIER_ORIGIN: "https://verifier.example",
  PAGES_CHAIN_PINS: JSON.stringify(pins("preview")),
  PAGES_RPC_ENDPOINTS: JSON.stringify({
    base: [
      { provider: "p1", url: "https://rpc1.example/base" },
      { provider: "p2", url: "https://rpc2.example/base" },
    ],
  }),
  PAGES_RPC_ORIGINS: "https://rpc1.example https://rpc2.example",
  PAGES_GAME_ORIGINS: "https://game.example",
  PAGES_OPERATOR_ORIGINS: "https://operator.example",
};
