---
title: Roadmap and feature status
description: Implementation status for current and planned Prismio language, tooling, platform, and library capabilities.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [roadmap, status, coming-soon]
related: [start/overview, releases/0.3.0, faq]
---

This page distinguishes shipped compiler behavior from intent. It assigns no dates to features. **0.3.0 was released on 10 December 2026**; the next release, 0.4.0, has no date yet.

| Area | 0.3 status |
| --- | --- |
| Self-hosted frontend and LLVM backend | Implemented |
| Native Windows, macOS, and Linux CI | Implemented |
| Ownership checks and AIF | Experimental |
| Cross-compilation (`--target`, `--sysroot`) | Implemented |
| WebAssembly modules (`--freestanding --target wasm32-unknown-unknown`) | Experimental |
| WASI 0.3 programs (`--target wasm32-wasip3`) | Experimental |
| `print` or files in a browser | Coming Soon |
| Importable standard-library modules | Implemented |
| Terminal colours and styles (`std.term`), `\e` / `\xHH` / `\u{…}` escapes | Implemented |
| Math (`std.math`): Float roots, rounding, logarithms, trigonometry, IEEE 754 constants; integer `pow`, `gcd`, `floorMod`, limits | Implemented |
| Integers of any width (`Int<N>`, `UInt<N>`) and the float types `F16`, `F32`, `F64`, `F128`, `BF16` | Implemented |
| Float loop reductions summed across SIMD lanes (`sum += x` in a loop); `--strict-float` keeps source order | Implemented |
| The standard traits (`Eq`, `Ord`, `Copy`, `Default`, `Display`, `Key`) for an unnamed-width `Int<N>` and for `F16`, `F32`, `BF16`, `F128`; `std.math` on `F32`; a `Vec` of integers wider than 64 bits | Coming Soon |
| Random numbers (`std.random`), checked, wrapping and saturating integer arithmetic | Implemented |
| Standard input (`std.io`): lines, tokens, bytes, and `Result` parsing | Implemented |
| JSON (`std.json`): a strict RFC 8259 reader and a writer | Implemented |
| Waiting on several descriptors (`std.task.poll`), `Child.tryWait()` | Implemented |
| Time (`std.time`): `Instant`, `Duration`, the wall clock, `sleep` | Implemented |
| Calendar dates, time zones, timers | Coming Soon |
| Files (`std.fs`): read, write, append, a line at a time, list, rename, remove, metadata | Implemented |
| Environment variables and the process id (`std.process`) | Implemented |
| `panic`, `unreachable`, `assert`, `exit` | Implemented |
| A `Never` return type for a function that always fails | Coming Soon |
| Growing text in a struct field (`StringBuilder`) | Implemented |
| `HashMap` removal and methods (`m.get`, `m.remove`, `m[k]`, …) | Implemented |
| Optional and `Result` methods (`unwrapOr`, `expect`, `map`, `andThen`, …) | Implemented |
| None-coalescing `a ?? b` | Implemented |
| `from std import {io, string}`, the import group with the directory first | Implemented |
| `fn main()` with no return type and no `return 0` | Implemented |
| Module qualifiers (`std.string.trim(x)`) | Implemented (calls only, by full import path) |
| Visibility: `public`, `private`, `internal` | Implemented (functions, `extern` declarations, global `let`s, structs with their fields, and enums) |
| Selective imports (`import m.name`) | Implemented |
| Aliased imports (`import m as n`) | Implemented |
| Method call syntax and `impl` blocks | Implemented |
| Traits and bounded generics | Implemented |
| Generics, monomorphization, and per-specialization container layout | Implemented |
| Inline storage for eligible `Vec<T>` structs | Implemented |
| `Slice<T>` views of a `Vec<T>` and nested slicing | Implemented |
| Local arrays with a written length (`Array<T, N>`, zero-filled; `[T]` when initialised), copied by value | Implemented |
| Arrays returned by value (`-> Array<T, N>`) and stored in struct fields | Implemented |
| Fixed-length array parameters, compiled once per length; array fields in generic structs and enum payloads | Coming Soon |
| Chunked `Vec<T, N>` and `Vec<T, Chunk>`, slices of arrays | Coming Soon |
| `HashSet<K>` (`insert`, `contains`, `remove`, `get`, `take`, `for key in set`, the set algebra, `shrinkToFit`); `HashMap` `upsert`, `modify`, `getOrInsertDefault`; `Hash` and `Hasher` for composite keys | Implemented |
| More collections: `VecDeque<T>`, a sorted map, a priority queue, a linked list | Coming Soon |
| Nested structs: `field: struct { … }` and `struct Name { … }` inside a struct, reached as `Outer.field` / `Outer.Name`; `{ … }` as a struct literal where the type is known | Implemented (not inside a generic struct) |
| Destructuring `let`: `let Point { x, y: b, .. } = p`, nested patterns, `mut` and `_` | Implemented (not in `match` arms or parameters) |
| Tuples: `(Int, String)`, `(a, b)`, `t.0`, `let (a, b) = t`, two to four elements; `Copy` and `Eq`/`==` | Implemented (no `Ord`, `Key` or `Display` yet) |
| Programmer-directed AoS↔SoA data views | Experimental (conversion, checked reads, mutation and round trip implemented) |
| `else if` chains, `while`, `loop`, `repeat(n)` | Implemented |
| Ranges `a..b` (end included) and `a..<b`, with `step` | Implemented |
| `for` over String, Vec, Slice, arrays, HashMap and `Iterator` types, with `(index, element)` | Implemented |
| Labelled loops: `outer@ for …`, `break@outer`, `continue@outer` | Implemented |
| Descending ranges (`10..0` counts down) | Implemented |
| `if`/`match` as expressions: `let x = if c { 1 } else { 2 }`, `match (e) { A => 1, _ => 2 }` | Implemented (a branch is one expression) |
| `if let`, `while let`, `let ... else` (a name for an optional, a variant for an enum) | Implemented |
| `match` arms with a guard (`x if x > 2`), a range (`1..9`, `1..<9`) or a string (`"stop"`) | Implemented (a `match` that has them ends in `_`) |
| Patterns inside a variant's pattern (`Outer.Wrap(Inner.A(v))`, `Outer.Plain(7)`), in `match`, `if let`, `while let` and `let ... else` | Implemented (a `match` that has them ends in `_`) |
| `break` with a value | Coming Soon |
| Payload enums and `Result` | Implemented |
| Scalar optionals (`Int?`, `Float?`, an enum's `T?`) by value, in containers | Implemented |
| Conversions: `as T?` that answer `none`, `as String`, text read at compile time | Implemented |
| An enum as its own type, exhaustive `match` over its variants | Implemented |
| Closures | Implemented |
| Closure bounds (`F: Fn(A) -> R`), solving a result type from the closure | Implemented |
| Inferred closure parameter types; storing or returning a function as `fn(A) -> R` | Implemented |
| User-written lifetimes | Coming Soon |
| Result and optional propagation: `let v = parse(s)?` | Implemented |
| Exceptions (`throw`, `catch`) | Coming Soon |
| `match` without parentheses, and an arm that is one statement or empty: `match s { A => x = 1, _ => }` | Implemented |
| Tasks: `spawn`, `join`, `Task<R>` | Experimental |
| `async fn`, lazy `Future<T>`, `await`, `scope { }`, `spawn { }` | Experimental |
| Blocking typed channels: `Channel<T>`, `for msg in c` | Implemented |
| Plain-data messages copied rather than boxed | Implemented |
| `select` over channels, non-blocking send and receive | Coming Soon |
| Typed pointers (`Ptr<T>`), volatile access, and pointer atomics with an explicit memory ordering (`std.sys`) | Experimental |
| Manual memory: closing the known [pointer holes and inconsistencies](/language/pointers#known-gaps-and-inconsistencies) | Coming in 0.4.0 |
| An `await` that gives its thread back, mutexes and other synchronization types | Coming Soon |
| Macros and compiler plug-ins | Coming Soon |
| Package manifest (`build.ums`) with profiles, project commands, native C sources, a lockfile and path dependencies | Implemented |
| Package registry and version solving | Coming Soon |
| Importing modules from a path dependency | Coming Soon |
| C++ sources in `native`, and static or shared library targets | Coming Soon |
| Language server (`prismio lsp`) and formatter (`prismio fmt`) | Implemented |
| Freestanding builds (`--freestanding`) and system calls (`std.sys`) | Experimental |
| Platform blocks (`linux { }`, `macos { }`, `windows { }`) | Implemented |
| A linter | Coming Soon |
| Android and iOS toolchains | Coming Soon |

**Manual memory is being reworked.** Typed pointers and raw memory work in 0.3 but have known safety holes and inconsistencies. We are working on them, and they will be fixed and stable by the v0.4.0 release.

Standard-library capabilities are importable modules, one per domain; see [the library status page](/stdlib). `std.io` is an import, so a program that names no I/O carries none.

Channels are the exception to "a library is a module you import": `Channel<T>` and its methods —
`send`, `receive`, `share`, `close`, `length`, `free`, and `for msg in c` — are lowered by the
compiler, in the same category as a Vec's `push` and indexing, so they need no import. A send blocks while the channel is full and a
receive blocks until a message arrives or the channel closes. See
[concurrency](/language/concurrency) and [async and await](/language/async-await).

Generic functions are specialized before type checking and code generation reaches their bodies.
Consequently, an eligible concrete `Vec<Flat>` instantiation may use inline storage while another
instantiation of the same template remains boxed; there is no erased generic body that guesses the
element representation at runtime.

**WebAssembly modules run without an operating system.** [`--freestanding --target wasm32-unknown-unknown`](/guides/freestanding#webassembly) builds one; a program that needs `print` or files builds for [WASI](/compiler/targets#webassembly) and runs in a host such as `wasmtime`. Cross-compilation to other targets works and has been built and run against `x86_64-apple-macos`.

`impl` is parsed and implemented: concrete specializations and generic inherent blocks such as
`impl<T> Box<T>` attach methods, and `x.f(a)` is rewritten to `f(x, a)` before overload resolution.
See [methods and `impl` blocks](/language/methods). `impl <Trait> for <Type>` and
`impl<T: Bound> Trait for Box<T>` are accepted and are how concrete or structurally matched types
satisfy a bound. Applicability includes the impl bounds, and coherence rejects overlapping generic
and concrete targets. Trait declarations and applications may also be generic, as in
`trait From<T>`, `impl From<Int> for String`, and the bound `U: From<Int>`; trait arguments are part
of applicability and coherence rather than being folded into a textual name.

Closures are implemented the same way, and it is the same mechanism: a closure is a struct plus a
`call` function, resolved by overloading after monomorphisation, so there is no function pointer and
no indirect call. Parameter types may be inferred from the call, the body is an expression, and captures are by value.
See [closures](/language/closures).

A trait bound is a **static check**, not a dispatch mechanism: a bound is verified at the
instantiation, where the concrete type is known, and the trait method call is resolved by ordinary
overload resolution. A trait object is the one opt-in form that dispatches at run time, through a vtable. Multiple bounds on one type
parameter are joined with `+`, or written after the signature in a `where` clause. A trait may
declare type parameters, default method bodies, supertraits, and associated constants, and an
`impl` may be generic. See
[traits and bounds](/language/traits).

The keyword token for `throw` exists in the frontend, but no statement using it is parsed. Token
presence is not implementation; its reference page stays Coming Soon until end-to-end tests establish
otherwise.
