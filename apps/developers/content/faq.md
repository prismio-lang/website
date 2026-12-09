---
title: Frequently asked questions
description: Current answers about Prismio stability, self-hosting, AIF, LLVM, platforms, standard modules, UMS, and compiler support.
status: stable
version: "0.1.0"
lastUpdated: "2026-12-10"
tags: [faq, support, status]
related: [start, roadmap, tooling/debugging-targets-and-build-tracing]
---

## Is Prismio production-ready?

No. Prismio 0.3 is active compiler development. Implemented behavior is tested, but syntax,
runtime contracts, manifests, diagnostics, AIF policy, and ABI details may change. Pin a compiler
revision for persistent work.

## Is the compiler really self-hosted?

Yes. The lexer, parser, AST, import resolver, semantic analysis, AIF, and LLVM IR generator are
written in Prismio. A target-neutral LLVM IR seed, pinned by hash in `bootstrap/zstage.json`, breaks the initial bootstrap cycle. Later generations
compile the current source and are checked for fixed-point agreement.

## What does AIF stand for?

Adaptive Inference Framework. It classifies allocation sites across stack, region, unique heap,
shared, and cycle-aware strategies and can explain or verify decisions. Source ownership rules do
not depend on receiving an aggressive tier.

## Does Prismio use LLVM?

Yes. LLVM 23 is the supported backend line. Self-hosted Prismio code constructs the module through
a narrow C wrapper around the LLVM C API. LLVM IR is verified before emission.

## Which language mechanisms are implemented?

The current suite covers generics, inherent and trait implementations, default trait methods,
multiple bounds, supertraits, associated constants and types, trait objects, `impl Trait`,
closures, payload enums, pattern matching, slices, DataView conversion, native tasks, and typed
blocking channels. Their exact stability and limitations remain documented per article and test.

## What standard modules exist?

`std/` is a tree. `std/core` holds what the language uses, and `Vec`, `HashMap`, optionals and `String` need no import; `HashSet` needs `import std.set`; `std.io`, `std.fs`, `std.process`, `std.time`, `std.math`, `std.sys` and the rest are imported by domain, listed on the
[user documentation's library page](https://docs.prismio.org/stdlib). `std.*` always comes from the library beside the running compiler;
inspect `prismio --version` when debugging resolution. See
[how the standard library is built](/runtime/standard-library).

## Does Prismio have a package registry?

No. UMS supplies `build.ums`, targets, profiles, project commands, local path dependencies, lock
information, native C sources and link inputs, and the project compiler host. It does not currently fetch packages from a
registry or solve remote version constraints.

## What concurrency model exists?

`spawn`, `join`, and `Task<R>` use native OS threads, and `async fn` with `await` runs on those
threads too (`await` blocks its thread while the task runs elsewhere). `Channel<T>` is a typed blocking
channel. There is no work-stealing executor and no user-facing mutex surface.

## What does the benchmark suite cover?

The maintained hosted catalog has 88 workloads: 73 implemented and 15 marked unsupported. Implemented
workloads compare equivalent Prismio, C++, and Rust algorithms with checksum validation. Missing
features are recorded rather than replaced with benchmark-only substitutes.

## Which documentation is authoritative?

The current compiler source and regression tests are the executable authority. Implementation
articles explain the code; specifications explain intended contracts; evidence records explain
measurements and rejected alternatives. When they differ, record the discrepancy and add a test.
