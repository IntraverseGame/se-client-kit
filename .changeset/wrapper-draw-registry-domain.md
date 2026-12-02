---
"@intraverse/se-client-wrapper": minor
---

The environment configuration document has a new optional field,
`drawRegistryDomain`: the draw registry's EIP-712 domain (`chainId`,
`verifyingContract`) under which a book round's signed start will be checked and
signed (RFC-008, W-75). It follows `registryDomain`'s rule: a chain id from 1 to
2^53 - 1 and a non-zero contract address; a malformed one makes the Wrapper and
the verify page refuse the document. A document without it stays valid, and
nothing uses the field yet. The Pages configuration tool takes it in
`PAGES_CHAIN_PINS` and writes it into both sites' documents right after
`registryDomain`, and an `earlierPins` entry may carry one; an entry that equals
the current pair, its draw domain included, is still refused.
