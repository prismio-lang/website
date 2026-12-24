---
title: Frequently asked questions
description: Concise answers about Prismio 0.3 stability, self-hosting, memory, platforms, packages, and documentation status.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [faq, support, status]
related: [start/overview, roadmap, compiler/targets]
---

## Is Prismio production-ready?

No. Version 0.3 is active compiler development. Implemented features are tested, but syntax, runtime contracts, AIF policy, and ABI details may change.

Use it for compiler/language development and controlled experiments. Pin the compiler revision for any persistent project and keep upgrade tests around ownership, FFI, and generated artifacts.

## Is the compiler really written in Prismio?

Yes. A target-neutral LLVM IR seed breaks the initial bootstrapping cycle; subsequent generations compile the Prismio compiler source. The seed is not committed to git: the compiler repository's `bootstrap/zstage.json` pins its SHA-256, size and source commit, and the bytes are downloaded from mirrors and cached per user.

The repository checks multiple generations and fixed points. Self-hosting proves the language/compiler can express and rebuild itself; it does not prove the compiler is bug-free.

## Does Prismio use garbage collection?

There is no single implicit tracing-GC model. The compiler enforces moves and borrows for move-only values, while experimental AIF classifies allocations across stack, region, unique, reference-counted, and cycle-aware tiers.

Source ownership rules remain the same regardless of the selected allocation tier. AIF policy is experimental and should not be reduced to “Prismio is GC” or “Prismio is always manual memory.”

## Which platforms are supported?

The compiler is built and tested on Windows (x86-64 and ARM64), macOS (Apple silicon) and Linux (x86-64 and ARM64) by the project's CI, which is started by hand rather than on every push. The compiler links three LLVM backends, AArch64, X86 and WebAssembly, so `--target` accepts those three families. WebAssembly targeting exists experimentally at the IR/runtime layer. Android and iOS toolchains are Coming Soon.

Native support does not yet imply a stable binary distribution, cross-compilation SDK, or ABI. LLVM 23.1.5 is the pinned backend line.

## Where is the standard library?

`String`, `Vec`, `HashMap`, optionals, tuples and the core traits are part of the language and need no import. The library's capabilities are [one import each](/stdlib): among them `std.io` for printing and input, `std.fs` for files, `std.process`, `std.time` and `std.math`. `std.*` resolves against the compiler's own library, so a local `std/` directory cannot shadow it.

Concurrency is not one of them, and that is not an omission: `spawn`, `join`, `Task<R>`, `async fn`, `await`, `scope { }` and `Channel<T>` are language features rather than libraries. [Networking](/stdlib/networking) is experimental TCP; anything above it, TLS and HTTP included, still needs local FFI integration.

## Does Prismio have Cargo, npm, or Go modules?

Not yet, in the sense that matters: there is no registry and nothing to fetch from one.

Prismio 0.3 has a `build.ums` manifest and a lockfile, and dependencies may name a local path. There is no registry and no dependency solver: a version constraint is recorded, not satisfied, and a dependency without a local path cannot be fetched. A resolved path is not yet on the import search either, so vendor source below the entry root and pin external revisions through source control. A manifest can also compile C sources of your own into a program and link libraries: see [Calling C from Prismio](/guides/calling-c) and the [package manager](/package-manager).

## Why does a keyword appear in highlighting but fail to compile?

Lexer or editor vocabulary can precede parser and semantic support. Only features marked Implemented or Experimental on this site should be expected to compile.

`throw` is a concrete example: the lexer reserves it, but 0.3 does not parse a feature for it.

## Are ordinary function parameters moved?

Not for move-only values. An ordinary string, Vec, or struct parameter borrows by default. Use `sink` to consume ownership and `inout` for caller-visible mutable borrowing. Scalars and fieldless enums copy.

## Is Prismio memory-safe?

Not completely, so do not rely on it as you would on safe Rust. The compiler refuses use after a move, storing what a function only borrowed, and views that outlive what they view, and an index out of range stops the program. A few programs it should refuse still compile and read freed memory; the [known issues](https://github.com/prismio-lang/prismio/blob/main/docs/KNOWN_ISSUES.md) list them.

## How is Prismio different from Rust, Go or Zig?

There are no lifetime annotations as in Rust, no tracing garbage collector as in Go, and no manual `free` as in Zig or C. The compiler chooses where each value lives and `prismio aif` shows what it chose and why. It is also far younger than any of them: see [when to use Prismio](/start/when-to-use).

## Does Prismio have references and lifetime syntax?

No general source-level `&` reference or user-written lifetime parameter exists in 0.3. The compiler still enforces call-scoped borrow modes, moves, scope, loop restrictions, and local-array escape checks.

## Why does `Int` not accept every integer operation?

`Int` is specifically signed 32-bit. Other widths and signedness are distinct. Prismio does not insert implicit numeric promotion, so cast intentionally with `as` after considering range.

## Can I return an array?

Yes, by value: declare the function `-> Array<T, N>` and the caller gets a copy of its own, from a local array, a literal or a zero-filled one. The elements must own nothing. A function declared `-> [T]` returns a view, so a local array cannot leave through it. A struct can hold an array too, as an `Array<T, N>` field. Use a `Vec<T>` when the length is not fixed or the elements own memory. See [returning and storing arrays](/language/arrays-and-lists#returning-and-storing-arrays).

## Are optionals available for every type?

Almost. `T?` works for numbers, `Bool`, `Char`, fieldless enums, `String`, `Vec`, structs and `Ptr`, and a scalar's `T?` costs no allocation. `T?` is the only optional: `Option<T>` no longer exists. Compare with `none`, or use `??`, `unwrapOr` and `expect`; comparison does not flow-narrow. See [optionals](/language/optionals).

## Can I use methods, traits, generics, or closures?

Yes. [Generics](/language/generics) — functions, structs, and enums take type parameters, and each instantiation is compiled separately. [Methods](/language/methods) are written in `impl` blocks, [traits](/language/traits) bound generics and can supply default methods, and [closures](/language/closures) are passed as a generic `F`.

`Vec<T>` is separate from that: it is built into the compiler and predates generics rather than being an instance of them.

## How are errors represented in programs?

As values. There are no exceptions, `try` or `catch`: a function that can fail returns `Result<T, E>`, and one whose answer may be absent returns an optional, `T?` — which `??`, `expect` and a comparison with `none` read. The postfix `?` operator applies to an optional value and needs `import std.core.option`. `Result` is an ordinary generic enum of the library, matched like any other. See [error handling](/language/error-handling).

## Are documentation error IDs compiler codes?

Not the same thing. URLs such as `/errors/use-after-move` are permanent documentation keys for one rule. Compiler 0.3 also prints a permanent code, such as `error[P4001]`, but most semantic errors share one, so the code names the stage and the page names the rule. See [compiler diagnostics](/compiler/diagnostics).

## Which documentation should I trust?

A page's `version` is the compiler it was last checked against. Use pages whose status is Implemented or Experimental for current code, and prefer a page marked `0.3.0` when two disagree. The draft specification is canonical prose; tested reference-compiler behavior is the executable oracle. Coming Soon pages are non-normative.

## Can I write a kernel or bare-metal code in Prismio?

Yes, for the cases the project tests. A `--freestanding` build links no C library and no startup files. `std.sys` provides volatile and atomic memory access, inline assembly, x86 port I/O, and raw system calls (`std.sys.syscall`), and the test suite boots small kernels written in Prismio under QEMU on AArch64 and 32-bit x86. See [freestanding programs](/guides/freestanding).

## Does Prismio have an editor language server?

Yes. `prismio lsp` serves diagnostics, hover, go to definition, completion and semantic tokens over LSP 3.17, and `prismio fmt` formats source. The VS Code extension and the JetBrains plugin, both on their marketplaces, are clients of the server; see [editors](/guides/editors).
