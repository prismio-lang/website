---
title: Compiler command-line reference
description: Complete Prismio 0.4 build, run, AST, AIF, target, optimization, and verification command reference.
status: stable
version: "0.4.0"
lastUpdated: "2026-12-11"
tags: [compiler, cli, flags, commands]
related: [start/build-and-run, compiler/aif, compiler/targets]
---

## General commands

```text
prismio build <source.psm> [-o output] [options]
prismio run <source.psm> [options] [-- program-args...]
prismio check <source.psm|build.ums> [--diagnostic-format=json] [--partial] [--freestanding] [--target <triple>] [--overlay <file> <text>]... [--module <name>]
prismio fmt <source.psm|build.ums|folder>... [--check] [--write] [--fix] [--range <from>:<to>]
prismio fmt --stdin [--ums] [--range <from>:<to>]
prismio dump-tokens
prismio test <source.psm> [name...]
prismio library-source <file.plib> <module>
prismio lsp
prismio dump-ast <source.psm>
prismio dump-tags
prismio dump-tokens
prismio library-modules [std.module]
prismio aif <source.psm> [aif-options]
prismio runtime-hash
prismio --version
```

Passing a `.psm` file without a command is accepted as a build shorthand. Prefer the explicit form in scripts.

The same commands with **no source named** act on the project the nearest ancestor `build.ums` describes, and a project may declare commands of its own that are invoked the same way:

```text
prismio init [name]
prismio build [--release | --profile <name>] [target...]
prismio run [--release | --profile <name>] [target] [-- program-args...]
prismio test [--release | --profile <name>] [name...]
prismio clean [--release | --profile <name>]
prismio <declared-command> [args...]
```

A word that does not end in `.psm` is a target's name, so `prismio build server`
builds the target `server` rather than looking for a file of that name.

Built-in commands take precedence, so a manifest cannot redefine one. See [the package manager](/package-manager) for the manifest and for declaring commands.

`--help` prints the command summary and, inside a project, the commands its manifest declares; `--help-all` adds the compiler-development commands and flags. An argument error names the problem and points at `--help` rather than printing the whole page. `--version` reports the Prismio compiler and linked/pinned LLVM version information used to identify documentation compatibility, plus the compiler and standard-library directories it resolved — the quickest way to confirm which toolchain is in use.

### Which toolchain ran the command

When a project declares `toolchain.host`, the installed compiler is a launcher: it hands the whole command to that project-local compiler. It says which one it used, on stderr:

```text
Using local toolchain: /repo/.prismio/build/debug/prismio
Using global toolchain: /opt/homebrew/opt/prismio/bin/prismio
```

You see `global` when the declared host is missing, was not built on this machine, will not start, or is from an older toolchain generation than the compiler you invoked. A host this machine did not build — one that came with a cloned repository — is never run, for any command (`P1077`); `prismio build` builds one. An older-generation host is rebuilt first, and the launcher says so (`P1064`). A project with no `toolchain` block has made no such choice and prints neither line.

The banner is suppressed whenever the command's stdout is a format, so `--diagnostic-format=json` and `aif --manifest` stay parseable.

## `build`

```bash
prismio build components/main.psm -o build/app
```

`build` resolves source/imports, runs compiler analysis, emits LLVM IR, and—unless the output ends in `.ll`—creates and links a native artifact. The input file's directory is the source import root.

If `-o` is omitted, the driver chooses its current default output. Automation should pass an explicit path so artifacts do not depend on host naming conventions.

## `run`

```bash
prismio run components/main.psm
```

`run` performs a build and launches the resulting program after successful compilation. Everything after `--` is passed to the program exactly as typed, and `run` exits with the program's own exit status. Compiler or linker failure exits nonzero and does not execute a stale artifact as though it were the requested program.

```bash
prismio run components/main.psm -- --port 8080
```

There is no `bootstrap` built-in. The Prismio compiler is built from its repository's `build.ums`, which names its C sources like any other project's. On a machine with no Prismio at all, `tools/bootstrap.py` (the same script on every platform) builds one from the seed `bootstrap/zstage.json` pins, which is downloaded and cached rather than stored in the repository. See [bootstrapping and fixed points](/compiler/bootstrap).

## Inspection commands

`check` runs everything `build` does up to code generation — imports, parsing, type checking, ownership — and reports the diagnostics without producing a program. `--diagnostic-format=json` writes them one JSON object per line for an editor. A file that is one module of a larger program is checked through that program, since its imports resolve against the program's entry and it may use names the program shares: `prismio check src/main.psm --overlay src/parse/stmt.psm buffer.psm` checks the program with `buffer.psm`'s text standing in for `stmt.psm`, which is how an editor checks unsaved changes. `--module std.map.hash` checks a standard-library module on its own.

`dump-ast` parses a source entry and prints the compiler's current AST representation for development. The textual representation is diagnostic/internal and is not a stable machine protocol.

`runtime-hash` prints the identity used to reason about the embedded/installed runtime content. It helps distinguish a compiler built with different runtime sources.

## Editor commands

These exist for editors and for CI; [Set up your editor](/guides/editors) shows them working.

For a manifest, `prismio fmt build.ums --fix` prints the migrated text; add `--write` to save it to the file. The formatter's manifest options are also listed in `prismio --help-all`.

- **`prismio lsp`** is the language server, over standard input and output. It is started by the editor, takes no arguments, and is a program of its own installed beside `prismio` (`P1099` if it is missing).
- **`prismio fmt <file|folder>...`** formats Prismio source. Name any number of files and folders; a folder stands for every `.psm` file under it, searched recursively in order, and a hidden folder inside it (`.git`, `.prismio`) is skipped. With no flag it prints the formatted text of one file to standard output; several files need a flag. `--check` writes nothing, prints `would reformat <file>` for each file that is not formatted and exits 1, which is the CI form; `--write` rewrites those files in place; `--range <from>:<to>` formats only those 1-based lines of one file. `--stdin` formats what is piped in (how an editor formats an unsaved buffer) and takes no file. Only whitespace moves; the one line it splits is an `if` that has an `else`, whose branches are each written on lines of their own (an `if` with no `else` stays as you wrote it). A `build.ums` is formatted by the manifest formatter ([the package manager](/package-manager#formatting-a-manifest)): a folder also stands for the `build.ums` files in it, `--stdin --ums` formats a manifest buffer, and `--fix` rewrites a string where a built-in word goes (`runtime = "none"` becomes `runtime = none`).
- **`prismio check build.ums`** checks a manifest with the same diagnostics (`UMS####` codes) and the same `--diagnostic-format=json` as a source.
- **`prismio check <entry> --type-of <file> <line> <column>`** prints the type of what is written at that position (1-based, columns in bytes) and nothing else: a name answers as hovering over it does, and an operator, call or literal answers with the expression's type. `<file>` is the entry or any module of its program, and may be written as the end of its path. Where nothing has a type it fails with `P1147`. A generic function's own body is not typed until it is instantiated, so a position inside one has no answer.
- **`prismio check --partial`** keeps type checking a program that does not parse, over the declarations and statements that did (a statement the parser cannot read is dropped alone, not the function around it); it holds back only the `unknown ...` errors, and `must return ... on every path` for a function that lost a statement, that the dropped text could have caused. **`--emit-index <file>`** writes what the compiler knows about the program (declarations, references, types) as JSON Lines, and **`--complete <file> <line> <column>`** adds what could be written at a placeholder; see the [protocol page](https://developers.prismio.org/tooling/ide-protocol).
- **`prismio library-modules [std.module]`** prints the modules a program can import from the library beside the compiler, one per line, with ` prelude` after those that need no import. With a module name it prints the files that one import reads, as `<module> <path>`.
- **`prismio dump-tags`** prints the built-in `@tag` table as tab-separated rows: the tag, the declarations it may sit on, its argument form, and its description.
- **`prismio dump-tokens`** prints the keywords, operators, built-in types and contextual keywords as one JSON object, so a grammar or lexer can be generated instead of copied.
- **`prismio build <module.psm> --emit plib --module <name> -o <out.plib>`** precompiles one library module, with `--target` and `--freestanding-target` for more code sections. It is how a toolchain's `stdlib/` is packaged; a program never needs it.
- **`prismio library-source <file.plib> <module>`** prints the source a compiled library module carries, which is what the language server shows for a definition in the standard library. `P1119` is a wrong argument list and `P1120` a file that cannot be read or that holds another module.

## Build options

| Option | Effect |
| --- | --- |
| `-o <path>` | Select output path; `.ll` emits LLVM IR only |
| `-O0` … `-O3` | How much the program is optimised; `-O3` by default, `-O0` with `-g` |
| `-Os`, `-Oz` | Optimise for size; `-Oz` is smaller still and usually slower |
| `-g` | Emit debug info; the program object is built at `-O0` unless an `-O` flag says otherwise |
| `--overflow-checks` | Trap on signed and unsigned integer overflow in your code |
| `--strict-float` | Add every float in source order, even in a [loop reduction](/specification/behavior#numeric-behavior) |
| `--verify` | Instrument and check allocation/free behavior |
| `--debug` | Use conservative analysis and extra debugging behavior |
| `--target wasm32` | Emit a WebAssembly-targeted module (experimental) |

`-O0` through `-O3` set the level the whole program, standard library included, is optimised and compiled at. With no flag a build is `-O3`, or `-O0` with `-g`; `-g -O2` gives an optimised program you can still step through. `-O0` builds fastest: the hosted benchmark program builds in 0.30 s at `-O0` and 0.86 s at `-O3`.

`-Os` and `-Oz` trade speed for size. On the same program the code is 36% smaller at `-Os` and 55% smaller at `-Oz`, which also outlines repeated instruction sequences into shared ones. Neither is a default, because both make the program slower.

With `-o file.ll`, the flag applies to the IR written. Record the complete compiler version and command in benchmarks.

`--strict-float` gives up the one reordering the language allows for floats. By default a loop that only adds into a float local (`sum += x`) may add its terms in any grouping, which lets the compiler split the sum across SIMD lanes: a plain sum runs in about a fifth of the time of the same loop in C++ or Rust. Use the flag when a sum must match a sequential result bit for bit. `strictFloat` in a `profiles` block does the same for a project.

`--verify` adds supported allocation/free lifecycle instrumentation. It can change performance and is intended for testing. `--debug` selects conservative analysis/debug behavior; it is not a promise of an integrated source debugger.

WebAssembly changes target layout/pointer width but does not provide complete browser or WASI packaging.

## Freestanding options

For a program with no operating system under it. See [freestanding programs](/guides/freestanding).

| Option | Effect |
| --- | --- |
| `--freestanding` | Link no installed runtime, C library or startup files; static image; lld |
| `--native <file>` | Compile a C or assembly file with the toolchain's clang and link it (repeatable) |
| `--native-flag <flag>` | One flag for every `--native` compile (repeatable) |
| `--link-arg <arg>` | One linker argument, such as `-T` and then a script (repeatable, in order) |
| `--target-features <list>` | LLVM feature string for code generation, such as `-neon,-fp-armv8` |
| `--code-model <model>` | `small`, `kernel`, `medium` or `large` |
| `--no-red-zone` | Mark every function `noredzone` |

`--freestanding` is for a bare-metal `--target` such as `aarch64-unknown-none-elf` or `i686-unknown-none-elf`, and needs `ld.lld` on `PATH`. It refuses a `std` module whose header does not admit freestanding code, with `P1094`: `std.io`, `std.fs`, `std.random`, `std.json`, `std.process`, `std.time`, `std.term`, `std.task` and `std.task.poll` are refused, while `std.math`, `std.iter`, `std.mem`, `std.platform`, `std.string`, `std.map`, `std.set`, `std.unicode`, `std.sys`, `std.core.option`, `std.core.iterator` and `std.core.number` build.

## AIF options

| Option | Effect |
| --- | --- |
| `--manifest` | Print the stable line-oriented compiler/CI manifest |
| `--summary` | Print an allocation-tier summary |
| `--why=<ID\|symbol>` | Explain a numbered report decision or stable manifest symbol |
| `--budget=<n>` | Set a positive analysis budget |
| `--theta-fields` | Include theta field information |
| `--owned-collections` | Treat collection ownership explicitly |
| `--copyable-collections` | Select copyable collection analysis mode |
| `--layout` | Print the ranked field-layout candidates and the one chosen |
| `--force-layout=<Type>:<hot>` | Force one layout candidate, for measurement |
| `--target <triple>` | Evaluate target-dependent sizes for the report |
| `--pir=off` | Leave the PIR move/drop plan out, to compare against |

Unknown commands and malformed flags exit nonzero. The default AIF report is an interactive interface and may evolve; use `aif --manifest` when automation needs the stable line-oriented protocol.

## Benchmarks

`prismio bench` is a command of the Prismio source repository's own `build.ums`, not a built-in: it runs `benchmarks/run.py` against the compiler that checkout builds, so it exists only inside a checkout. Every argument after `bench` goes to the runner.

```bash
prismio bench
prismio bench --suite hosted --runs 9
prismio bench --suite freestanding --only fibonacci --scale 4
```

| Option | Effect |
| --- | --- |
| `--suite hosted\|freestanding\|all` | Which suite to run; the default is both. The freestanding suite is skipped, with a note naming the missing tool, when `clang`, `ld.lld`, `qemu-system-aarch64` or `rustc` with `rust-src` is not installed |
| `--runs N` | Timing samples per hosted arm. The freestanding suite counts instructions exactly, so it boots each arm at most three times to confirm the count repeats |
| `--only NAME` | Run one workload (repeatable); a name is checked against both suites |
| `--scale N` | Multiply the size of every freestanding workload by `N` (default 1); the hosted workloads have fixed inputs |
| `--output FILE` | Where the JSON goes; the HTML report is written beside it |
| `--list` | Print the catalog and exit |

The **hosted** suite compares Prismio with C++ and Rust on the host operating system and reports time. The **freestanding** suite compares Prismio with C and Rust on bare-metal AArch64 under QEMU and reports guest instructions; see [freestanding benchmarks](/guides/freestanding-benchmarks). Both land in one `results.json` and one report, in tabs.

## Exit behavior

Successful inspection/build operations exit zero. Invalid arguments, missing input, compilation failure, IR verification failure, or object/link failure produce a nonzero result. `run` and a project command exit with the status of the program or step that ran, so a program that returns 3 makes `prismio run` exit 3.

Do not parse color, whitespace, or prose from interactive commands as a stable API. For AIF records use `--manifest`; for other commands assert the exit status and expected artifact, and for negative compiler tests match only the diagnostic fragment needed to identify the rule.

## Script examples

Build a debuggable IR artifact:

```bash
prismio build components/main.psm -o build/main.ll -O0
```

Build a verified native test artifact:

```bash
prismio build tests/ownership.psm -o build/ownership-test --verify
```

Inspect one allocation decision:

```bash
prismio aif components/main.psm --why=request_buffer
```

Because the CLI is pre-1.0, scripts should also pin `prismio --version` and fail early when it differs from the expected toolchain.
