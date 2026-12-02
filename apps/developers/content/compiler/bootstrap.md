---
title: Bootstrapping and fixed points
description: Build Prismio compiler generations from the target-neutral seed or a trusted previous compiler.
status: stable
version: "0.1.0"
lastUpdated: "2026-12-02"
tags: [compiler, bootstrap, self-hosting, reproducibility]
related: [start/development-setup, start/local-compiler-loop, testing/fixed-point-verification]
---

Self-hosting creates a cycle: Prismio source needs a Prismio compiler. The project breaks it with target-neutral LLVM IR for a seed compiler. The seed is not in git: it is about 40 MB of IR, and every committed refresh used to stay in the history. Git holds only its pin, `bootstrap/zstage.json`; the bytes live on mirrors and are accepted only if they match.

The seed is a trust anchor, not the preferred everyday implementation. Its job is to reconstruct a current compiler whose later generations can be checked against one another.

## The pin

```json
{
  "seed": "sha256:<hex>",
  "size": 40575785,
  "built_from": "<commit>",
  "cut": "2026-12-02",
  "host": "darwin-arm64",
  "mirrors": [
    "https://bootstrap.prismio.org/seed/",
    "https://github.com/prismio-lang/prismio-bootstrap/releases/download/seeds/"
  ]
}
```

`seed` and `size` describe the uncompressed IR. A mirror serves it as `<mirror><hex>.ll.xz`, and a download is accepted only if it decompresses to exactly that many bytes with that SHA-256. Any mirror is therefore as trustworthy as any other, a dead or corrupted one costs only a retry, and the pin does not depend on which version of xz compressed the file. `built_from` is the commit the seed was cut from.

The seed is cached per user, in `~/.cache/prismio/stage0/` (`%LOCALAPPDATA%\prismio\stage0` on Windows, or `$PRISMIO_CACHE_DIR/stage0`), so every checkout shares one download. The code is `tools/stage0_store.py`.

## Generation workflow

```bash
python3 tools/bootstrap.py --seed --out build/gen0
python3 tools/bootstrap.py --compiler build/gen0 --out build/gen1
python3 tools/bootstrap.py --compiler build/gen1 --out build/gen2 --promote
```

`python3 tools/bootstrap_chain.py` builds all three and downloads nothing it does not need; it works with no `prismio` at all. Where the installed compiler can read the checkout's `build.ums`, `prismio bootstrap` runs the same script.

### Where `prismio bootstrap` starts

`tools/bootstrap_chain.py` tries these in order, and moves to the next when one cannot build the tree:

1. the pinned seed, if it is already cached;
2. this checkout's project host, if this machine promoted it (its `.trusted` stamp);
3. `build/gen2` from an earlier run of the same script;
4. an installed `prismio`: the one on `PATH`, and the one under `$PRISMIO_INSTALL` or `~/.prismio`;
5. the pinned seed, downloaded.

Whether a compiler can build the tree is found out by trying it. A version number would not answer it: `src/` changes between releases, and your own edits change it again. Because nothing vouches for such a compiler, its result is accepted only if `gen1` and `gen2` emit identical IR for `src/main.psm`. A start that failed, the cached seed included, is put last for the same sources once another start has built them. A binary inside the checkout is run only with a matching stamp (on Windows, not at all), so a checkout cannot bring a program that gets run.

`--seed` uses the pinned seed and nothing else; `--promote` installs `gen2` as the local toolchain. A bootstrap that started from a local compiler says nothing about whether the pin still builds `src/`. The gate's `seed` check and CI answer that, because `tools/bootstrap.py --seed` only ever means the pin. `prismio seed` cuts a new seed (below).

Conceptually:

- the pinned seed produces `gen0` for the host;
- `gen0` compiles the current Prismio compiler source into `gen1`;
- `gen1` compiles the same source into `gen2`; and
- fixed-point checks compare the relevant `gen1` and `gen2` outputs.

Use explicit paths for every compiler generation so an unrelated `prismio` on `PATH` cannot enter the chain.

`tools/bootstrap.py` is one script for every platform (it replaces the `.sh`/`.ps1` pair). Each generation compiles `src/main.psm`, lowers the resulting IR with Clang, rebuilds runtime/backend C sources from the current tree, and links LLVM C API support; the Windows differences (the `.exe` suffix, the export table `run --jit` needs, the 16 MiB stack, `LLVM-C.dll` beside the compiler) live in the same file. Use it instead of manually reproducing its link command when validating self-hosting.

In seed mode it lowers the pinned seed (or the `.ll` or `.ll.xz` file named after `--seed`); in compiler mode it asks the named compiler to `build src/main.psm` to LLVM IR and links that itself. Either way it compiles the current C sources with real LLVM headers, in parallel, through content-derived cache keys, and installs a cache entry by rename. `PRISMIO_LLVM_DIR` overrides the toolchain recorded by `tools/setup_llvm.py`; `PRISMIO_OBJ_CACHE=0` provides a cache-bypass diagnostic path; `--keep` keeps the work directory; `--print-cache-key <source.c>` prints a source's key and does nothing else (a test uses it).

### Promoting a generation

`--promote` makes the last generation this checkout's local toolchain. It runs that generation's own `build --release` (which installs `.prismio/build/release/prismio`, the project host, with the `lib/` and `stdlib/` built beside it and the `prismio.trusted` stamp) and then `build` (the debug compiler that `prismio build`, `suite` and `verify` run). It does not copy the binary: a copied host has no trust stamp and is refused. Promote after a change the old host cannot build, such as a `src/` that uses new syntax.

### Cutting and publishing a seed

`prismio seed` takes a subcommand (`tools/stage0.py`):

| Command | What it does |
| --- | --- |
| `prismio seed` | Cuts a seed from `build/gen2`, checks it, puts it in the cache and repins `bootstrap/zstage.json`. Publishes nothing. |
| `prismio seed publish` | Uploads the pinned seed to every mirror and reads each copy back. Nothing is overwritten. |
| `prismio seed status` | The pin, whether it is cached, and whether each mirror serves it. |
| `prismio seed verify` | Clones `built_from`, bootstraps it from the pin, cuts there and compares. |
| `prismio seed fetch` | Downloads the pin into the cache and prints its path. |

A cut refuses uncommitted changes under `src/`, `std/`, `runtime/` or `build.ums`, so `built_from` names exactly what was cut. It builds `src/main.psm` with `PRISMIO_SEED_IR=1` and refuses a compiler whose two outputs differ. It strips the target triple and data layout so clang targets whatever host it runs on, and renames the std library paths in the IR to `std/...`, so the bytes do not depend on the directory they were cut in. Then it builds a compiler from the cut alone and requires that compiler to emit the cut again, which also refuses a stale `build/gen2`.

Publishing to the R2 bucket needs `PRISMIO_STAGE0_R2_ACCOUNT`, `_ACCESS_KEY` and `_SECRET`; the GitHub mirror uses the signed-in `gh`. Commit the new pin only after it is published: the gate's `stage0_published` check refuses a pin that a mirror does not serve.

## Why the runtime and backend C sources come from the working tree

The compiler is not only Prismio code. Its runtime and its LLVM backend bridge are C, and a change to either has to reach the next generation. This repository's `build.ums` lists those files as `native` sources of its `prismio` target, so `prismio build` compiles them from the working tree on every build (through a cache keyed by their content) and links them into the new compiler. Nothing about them is built into the compiler doing the building. An older generation, the installed compiler and the project's own host all produce a compiler with the current C, and `tools/bootstrap.py` does the same when no compiler exists yet.

Two things are still true. The frontend source must be parseable by the compiler doing the build, which is what the pinned seed has to stay able to do. (When `src/` is about to use syntax the pinned seed predates, the frontend learns it first, then a seed is cut, published and pinned, and only then does `src/` use it.) And the programs a compiler builds link the runtime library installed beside it, so a runtime edit needs that library re-emitted: a compiler with a source tree beside it refuses to build with a library made from different runtime sources (`P1004`) rather than link a stale one.

## Fixed-point meaning

A fixed-point check compares successive compiler outputs. It detects a compiler whose behavior depends on the generation used to build it. CI also rejects duplicate symbols in generated IR and verifies that the seed contains no host-specific target triple.

The `gate` profile makes the comparison concrete (`tools/testkit/checks.py`). `generations`
bootstraps two successors from the release candidate, `fixpoint` emits their compiler IR and
compares it, `candidate_reproduces` checks that the release candidate reproduces generation one,
`seed` confirms the pinned seed can still build a compiler that builds this tree, and
`stage0_published` that every mirror in the pin serves it. The same
profile then runs every test, both differentials, the benchmark checksums, the verifier sweep,
the JIT, cross-target and packaging checks.

A fixed point does not prove the compiler implements the intended language; two generations can agree on the same bug. Positive/negative regression tests and specification conformance remain necessary. The fixed point specifically establishes generation stability for the checked artifacts.

Native executable bytes can contain platform linker metadata, so the repository workflow compares the appropriate canonical outputs rather than assuming every final binary is bit-identical across hosts.

## Diagnose divergence

When generations disagree:

1. rerun from a clean set of explicitly named build outputs;
2. confirm Prismio and LLVM versions;
3. emit compiler LLVM IR from both relevant generations;
4. find the earliest differing declaration/function;
5. reduce it to a small source program;
6. add a regression test; and
7. determine whether the older or newer behavior matches the intended specification.

Do not update the trusted seed merely to make a divergence disappear. Seed updates should be reviewable consequences of intentional compiler/toolchain changes.

## Platform neutrality

Seed IR must not embed a host target triple or other machine-specific assumptions. Host LLVM/Clang supplies native lowering when the seed is instantiated. CI checks Windows, macOS, and Linux workflows so portability failures surface before a seed is trusted.

## Reproducibility record

For a release, record source revision, seed identity, Prismio version, LLVM version, host/target, bootstrap commands, regression result, AIF oracle result, and fixed-point comparison. This information lets another maintainer reproduce the trust chain instead of relying on an unlabeled compiler binary.

Record how each generation was built, with `prismio build` or with the bootstrap scripts. Both compile the runtime and backend C from the working tree, so the record is what lets a reader tell them apart.
