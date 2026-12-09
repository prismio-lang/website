---
title: Bootstrapping and fixed points
description: How a machine with no Prismio gets its first compiler, and where the contributor details live.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [compiler, bootstrap, self-hosting, reproducibility]
no-command: a pointer page; the commands are in the developer documentation
related: [start/installation, specification/conformance]
---

Self-hosting creates a cycle: the Prismio compiler is written in Prismio, so building it needs a Prismio compiler. The project breaks the cycle with a **seed**, target-neutral LLVM IR for an earlier compiler.

## What you need to know as a user

- **Installing Prismio does not involve the seed.** The release archive contains a ready compiler; see [Installation](/start/installation).
- **The seed is not stored in git.** The compiler repository holds only `bootstrap/zstage.json`, which pins the seed's SHA-256, its size, the commit it was cut from and the mirrors that serve it.
- **A machine with no compiler** downloads the pinned seed once, checks its hash and caches it per user in `~/.cache/prismio/stage0/` (`PRISMIO_CACHE_DIR` overrides the location). It then builds a compiler from the seed and uses that compiler to rebuild itself.
- **The seed is a trust anchor, not an everyday compiler.** Later generations are compared with one another (a fixed point) so a compiler cannot quietly depend on the generation that built it.

## For contributors

Generation workflow, fixed-point checks, how to diagnose divergence, platform neutrality and the reproducibility record are compiler-internal. They are in the developer documentation: [Bootstrapping and fixed points](https://developers.prismio.org/compiler/bootstrap) and the [contributor guide](https://developers.prismio.org/start/compiler-development).
