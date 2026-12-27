---
title: Compiler command-line reference
description: Complete Prismio 0.3 build, run, test, project-command, AST, AIF, target, optimization, editor, library, and verification command reference.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-28"
tags: [compiler, cli, flags, commands]
related: [start/local-compiler-loop, aif/overview, tooling/debugging-targets-and-build-tracing]
---

## General commands

```text
prismio build <source.psm> [-o output] [options]
prismio run <source.psm> [options] [-- program-args...]
prismio check <source.psm|build.ums> [--diagnostic-format=json] [--partial] [--overlay <file> <text>]... [--module <name>]
prismio fmt <source.psm|build.ums|folder>... [--check] [--write] [--fix] [--range <from>:<to>]
prismio fmt --stdin [--ums] [--range <from>:<to>]
prismio test <source.psm> [name...]
prismio dump-ast <source.psm>
prismio dump-tokens
prismio dump-tags
prismio aif <source.psm> [aif-options]
prismio library-source <file.plib> <module>
prismio library-modules [std.module]
prismio lsp
prismio runtime-hash
prismio --version
```

Passing a `.psm` file without a command is accepted as a build shorthand. Prefer the explicit form in scripts.

The same commands with **no source named** act on the project the nearest ancestor `build.ums` describes, and a project may declare commands of its own that are invoked the same way:

```text
prismio init [name]
prismio build [--release] [target...]
prismio run [--release] [target] [-- program-args...]
prismio test [--release] [test...]
prismio clean [--release]
prismio <declared-command> [args...]
```

Built-in commands take precedence, so a manifest cannot redefine one. See the
[`build.ums` reference](/tooling/build-manifest) for project configuration and declared commands.

`--help` prints the user command summary and, in a project, its declared commands; `--help-all`
adds the compiler-development commands and flags: `dump-ast`, `aif`, `runtime-hash`, `build --emit plib`, `--emit-pir`, `--pir-coverage`, `--pir-run`, `--emit-deps`, `--emit-link-key`, `--force-layout` and `--verify`. `--version` reports the Prismio compiler and linked/pinned LLVM version information used to identify documentation compatibility.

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

`run` performs a build and launches the resulting program after successful compilation, passing it
everything after `--` as its argument vector and exiting with its status. Every program the driver
starts -- `run`'s, a project command's step, a forwarded host -- is started through
`compiler_spawn_wait` (runtime/build_driver.c) with an argument vector, never a shell line.

## Building a compiler

There is no built-in `bootstrap` verb (this checkout's `build.ums` declares a project command of that name). The compiler is an ordinary UMS target whose `native` block lists
its backend and runtime sources, so `prismio build` in the checkout builds one, and nothing
installed knows which files make one. `tools/bootstrap.py` remains the independent path, including from
the pinned seed. A named generation run from the checkout (`build/gen2 build`) builds and
promotes the project host with that generation.

## Editor and library commands

- `prismio fmt <file|folder>...` formats source. `--check` writes nothing and exits 1 for each file not formatted (CI form); `--write` rewrites in place; `--range <from>:<to>` formats 1-based lines of one file; `--stdin` formats piped text (an editor's unsaved buffer); `--ums` selects the manifest formatter; `--fix` rewrites a string where a built-in word goes in `build.ums`.
- `prismio lsp` runs the language server over stdin/stdout. It is a separate program installed beside `prismio`; `P1099` if it is missing.
- `prismio check <entry> --type-of <file> <line> <column>` prints the type at a position (`P1147` when nothing there has one). `--partial` type checks a program that does not parse; `--emit-index <file>` writes declarations, references and types as JSON Lines; with it, `--complete <file> <line> <column>` writes what could be written at a placeholder there instead of the full index.
- `prismio library-source <file.plib> <module>` prints the source a compiled library module carries (`P1119` wrong arguments, `P1120` unreadable or another module).
- `prismio library-modules [std.module]` lists what a program can import from the library beside the compiler, one per line, with ` prelude` after modules that need no import. With a module name it lists the files that one import reads, as `<module> <path>`.
- `prismio dump-tokens` prints keywords, operators, built-in types and contextual keywords as one JSON object.
- `prismio dump-tags` prints the built-in tag table: each tag, the declaration kinds it may sit on, its lowering, and its message.
- `prismio build <module.psm> --emit plib --module <name> -o <out.plib>` precompiles one library module (`P1126`, `P1127` for its missing options). A program never needs it.

## Inspection commands

`dump-ast` runs imports and semantic analysis through `dumpAstCommand()` and prints JSON consumed by
the independent AIF oracle. The schema is an internal compiler/oracle contract rather than a public
application protocol, but changes must update the oracle and differential fixtures together.

`runtime-hash` prints the identity used to reason about the embedded/installed runtime content. It helps distinguish a compiler built with different runtime sources.

## Build options

| Option | Effect |
| --- | --- |
| `-o <path>` | Select output path; `.ll` emits LLVM IR only |
| `-O0` … `-O3` | The level the program's object step runs at; `-O3` by default, `-O0` with `-g` |
| `-Os`, `-Oz` | Size levels: `optsize` (and `minsize` for `-Oz`) on every function, LLVM's O2 pipeline |
| `-g` | Emit DWARF and lower the program object at `-O0` for inspectable locals, unless an `-O` flag is given |
| `--verify` | Instrument and check allocation/free behavior |
| `--debug` | Use conservative analysis and extra debugging behavior |
| `--overflow-checks` | Emit checked integer arithmetic where implemented |
| `--target <triple>` | Select an LLVM target triple and target data layout |
| `--sysroot <path>` | Pass a target SDK to the native link step |
| `--jit` | Run through ORC JIT; valid only with `run` and not with `--target` |
| `--freestanding` | No installed runtime, C library or startup files; static, linked by lld. See [the freestanding profile](/runtime/platform-and-packaging#the-freestanding-profile) |
| `--native <file>`, `--native-flag <flag>` | A source the toolchain's clang compiles and links, and a flag for that compile (repeatable) |
| `--link-arg <arg>` | One linker argument (repeatable, in order) |
| `--target-features <list>`, `--code-model <model>`, `--no-red-zone` | Code generation settings a kernel needs |

The flag is read by `program_opt_level` in `runtime/build_driver.c` and becomes the level
`ir_emit_object` runs `default<O<n>>` and the machine-code generator at (`None`, `Less`,
`Default`, `Aggressive`, as clang maps them) over the merged program. With no flag it is 3, or 0
for `-g`. LLVM 23 has no `Os` or `Oz` pipeline, so `-Os` and `-Oz` mark every function `optsize`
(`-Oz` also `minsize`, which turns on AArch64's machine outliner) and run O2; `-Oz` leaves the loop
vectorizer off, as clang does. `-o x.ll` applies the level to the program's own module as it is
written (`ir_write_output_file`), and `run --jit` to the merged module before ORC compiles it.

Until 2026-10-14 the flag ran a second pipeline over the frontend's module, and the object step
ignored it: `-O0` was a fully optimised build and `-O3` optimised twice (0.86 s with no flag,
1.15 s at `-O3`, on the hosted benchmark program). Record the complete compiler version and
command in benchmarks.

`--verify` adds supported allocation/free lifecycle instrumentation. It can change performance and is intended for testing. `--debug` selects conservative analysis/debug behavior; it is not a promise of an integrated source debugger.

`--target` calls `targetSelect()` and asks LLVM for the triple's pointer width and data layout. The
native build still requires a matching packaged runtime or target C environment. WebAssembly target
selection does not by itself provide browser or WASI packaging.

## AIF options

| Option | Effect |
| --- | --- |
| `--manifest` | Print the stable line-oriented compiler/CI manifest |
| `--summary` | Print an allocation-tier summary |
| `--why=<ID\|symbol>` | Explain a numbered report decision or stable manifest symbol |
| `--budget=<n>` | Set a positive analysis budget |
| `--theta-fields` | Evaluate the stack threshold by field count for oracle comparison |
| `--owned-collections` | Treat collection ownership explicitly |
| `--copyable-collections` | Select copyable collection analysis mode |
| `--layout` | Print ranked layout candidates and the emitted selection |
| `--force-layout=<Type>:<hot>` | Force one candidate for measurement |
| `--target <triple>` | Evaluate target-dependent sizes for reports/layout |

Unknown commands and malformed flags exit nonzero. The default AIF report is an interactive interface and may evolve; use `aif --manifest` when automation needs the stable line-oriented protocol.

## Dispatch implementation

`main()` gives project-shaped invocations to `dispatchToUmsHost()` and the UMS command layer; a
source argument selects the single-file driver.

`--internal-host-abi <token>` is answered **before** dispatch and is deliberately absent from
`--help`. It is a protocol between two compilers: the command prints this executable's own
`PRISMIO_HOST_ABI` and exits 0 only when the argument matches. The launcher runs it against
`toolchain.host` before forwarding anything, and a compiler predating the command rejects the
argument as unknown and exits 1 — which is the same answer. Answering it before dispatch is what
keeps the reply about the binary asked rather than about the host it would otherwise forward to,
and what stops the launcher's own probe from recursing. See
[Compiler host and promotion](/tooling/compiler-host-and-promotion). `cliAif()` parses analysis flags and calls
`aifCommand()`. There is no bootstrap parser: `bootstrap` is not a built-in, so the installed compiler answers it with `P1039` unknown command (in a checkout, `build.ums` declares it as a project command).
The build/run parser validates incompatible pairs such as `--jit` with `--target` before calling
`compileSource()`.

## Exit behavior

Successful inspection/build operations exit zero. Invalid arguments, missing input, compilation failure, IR verification failure, object/link failure, or a failed run step produce a nonzero result.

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
