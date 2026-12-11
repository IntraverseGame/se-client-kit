---
"@intraverse/se-client-wrapper": patch
---

Ship the Wrapper's JavaScript as two files: a `crypto` chunk (noble's curves
and hashes, and the kit's signing code) and the rest. Each is a module script
of the page with its own Subresource Integrity, the `crypto` chunk's first, so
the integrity check still covers every script in every browser the build
targets. The `crypto` chunk changes only with that code, so after a release
that leaves it unchanged a returning player's browser revalidates it instead of
downloading it again.
