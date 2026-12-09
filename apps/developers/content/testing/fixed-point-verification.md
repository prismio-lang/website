---
title: Self-hosted fixed-point verification
description: How Prismio compares compiler generations, seed output, deterministic IR, and packaged toolchains to protect bootstrap trust.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [testing, bootstrap, determinism]
related: [compiler/bootstrap, tooling/compiler-host-and-promotion, runtime/platform-and-packaging]
---

A self-hosted compiler can reproduce the same bug across generations. Fixed-point agreement is a
determinism and bootstrap check, not a proof of semantic correctness.

The target-neutral pinned seed builds an initial native compiler. That generation compiles the
current source into the next, which compiles it again. Relevant emitted compiler IR is compared
between successive generations.

```bash
python3 tools/bootstrap.py --seed --out build/gen0
python3 tools/bootstrap.py --compiler build/gen0 --out build/gen1
python3 tools/bootstrap.py --compiler build/gen1 --out build/gen2
```

Generate compiler IR with both later generations and compare the normalized artifacts. A mismatch
can come from nondeterministic iteration, unstable symbol identity, uninitialized state, target
metadata, or a genuine compiler semantic difference.

Seed agreement asks a separate question: can the pinned bootstrap seed still reach the
current source and expected generation? Refreshing the seed requires a trusted deterministic
compiler and should never be used to hide unexplained divergence.

Packaging verification then ensures the result works without repository-relative sources or
libraries. All three layers are required for a credible release.

## Generation gate

The `gate` profile (`prismio gate`) is the release-level implementation; its checks are in
`tools/testkit/checks.py`. `generations` builds generation one and generation two from the
packaged candidate through `tools/bootstrap.py`, into a private work directory. The two binaries
are both executable tests; the corresponding emitted IR carries the stronger reproducibility
signal.

`fixpoint` compares the two generations' IR for `src/main.psm`. A byte-identical fixed point means
the compiler built by generation one emits the same compiler representation as the compiler built
by generation two. `candidate_reproduces` additionally asks the release candidate to reproduce the
generation-one IR, preventing a separately built candidate from escaping the cycle.

`seed` bootstraps from the seed `bootstrap/zstage.json` pins, the way a new machine does, and
verifies the result still builds this tree. `stage0_published` downloads that seed from every
mirror in the pin and checks its hash, so a pin that exists on one machine only cannot pass.
Cutting a new seed is an explicit operation through `prismio seed`; it must follow reviewed
source/runtime changes and a successful fixed point. `prismio seed verify` re-cuts from the
pin's `built_from` commit and compares ([bootstrapping](/compiler/bootstrap)).

## Other gate checks

| Check | Gate |
| --- | --- |
| `source_lists`, `externs` | Source inventories match the repository and every extern has a definition |
| the tests | Every fixture and harness test against the candidate |
| `aif_differential`, `pir_differential` | Native AIF agrees with the independent model; the PIR interpreter with compiled programs |
| `corpus`, `gate_workloads` | Every benchmark workload prints its recorded checksum |
| `verify_sweep` | Runtime ledger reports no supported lifecycle violations |
| `curated_runtime_off`, `object_cache_off` | The environment switches still give right answers |
| `jit_run` | ORC execution matches native expectations |
| `cross_target` | Cross artifacts for another triple build |
| `packaged_toolchain` | Installed layout works without checkout-relative resources |
| `mnemonic_diff` (`--old`) | Reports function-level code-shape drift for review |

A check can be run alone, for example `prismio gate -k fixpoint -k generations`.

Differences can come from nondeterministic declaration order, temporary paths, timestamps,
uninitialized data, target defaults, hash iteration, or a real semantic change. Normalize only
fields proven irrelevant to executable meaning. Never copy generation-two output over generation
one to “fix” a mismatch; identify the producer of the differing bytes.
