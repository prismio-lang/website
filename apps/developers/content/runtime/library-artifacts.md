---
title: Library artifacts — runtime bitcode and PLIB
description: The two shipped library formats, the PLIB v4 container with a code section per target, how both are merged into a program, and the rules for changing either producer.
status: stable
version: "0.3.0"
lastUpdated: "2026-11-25"
tags: [runtime, packaging, llvm, stdlib]
related: [runtime/standard-library, runtime/platform-and-packaging, llvm/runtime-ir-and-optimization, tooling/compiler-host-and-promotion, cookbook/add-a-runtime-or-stdlib-api]
---

A Prismio toolchain ships two kinds of library artifact, and both exist for the same reason: the optimizer has to see library bodies while it is optimizing the program, which an archive linked afterwards cannot provide.

| Artifact | Holds | Produced from | Consumed by |
| --- | --- | --- | --- |
| `lib/runtime/<module>.bc` | One runtime translation unit as LLVM bitcode | `runtime/*.c` via `clang -emit-llvm` | Merged into every program |
| `stdlib/<path>.plib` | One standard-library module: metadata, interface and bitcode per target | `std/**.psm` via `--emit plib` | Merged when the program imports it |

Both are **per module**, deliberately. A single monolithic runtime artifact would be one file to replace for any change and one unit for LLVM to reason about; the sharded form keeps each translation unit independently replaceable and independently validated on disk, while `ir_link_library_modules` still merges them as one transaction.

## Runtime bitcode

`RUNTIME_MODULES` in `tools/toolchain_layout.psm` and `prismio_toolchain_files[]` in `runtime/build_driver.c` name the same set — currently `lang_runtime.c` and `program_support.c` — and `tools/check_source_lists.py` asserts they agree. The compiler enumerates `lib/runtime/*.bc` when it links, and requires each module's `.verify` partner. Each is emitted twice: the ordinary module and a `.verify` variant compiled with `PRISMIO_AIF_VERIFY`, because a verify build must account for allocations made inside the runtime as well as in generated code.

The compile flags are part of the contract:

```bash
clang -O2 -fno-stack-check -fno-stack-protector \
      -ffile-compilation-dir=. -Wno-deprecated-declarations [-DPRISMIO_AIF_VERIFY] \
      -emit-llvm -c runtime/<module>.c -o lib/runtime/<module>[.verify].bc
```

`-fno-stack-check` and `-fno-stack-protector` are not tuning. Apple and Homebrew clang configuration files inject stack-probing attributes intended for immediate native code generation; they are not a portable bitcode contract, and a later backend can reject the merged module because of them. Stack protection belongs to the final whole-program invocation.

A macOS build also passes `-mmacosx-version-min` and, for the host, `-isysroot` from `xcrun`: without them clang leaves the `SDK Version` module flag out of the bitcode and the program is stamped with the floor.

Cross targets get their own subdirectory — `lib/runtime/<triple>/<module>.bc` — selected by `find_runtime_bitcode` when the target is explicit. A prefix carries only the targets it was packaged for, and a miss is an installation error naming the file rather than a silent host-module substitution.

## PLIB v4

A PLIB is a flat container, deliberately simple and deterministic. Its reader and writer are both in `runtime/build_driver.c`.

```text
offset  size          field
0       8             magic "PRPLIB4\n"
8       4             module name length      (u32 LE)
12      4             metadata length         (u32 LE)
16      8             interface length        (u64 LE)
24      4             section count           (u32 LE)
28      ...           module name             ("std.collections.map")
        ...           metadata                (text, one fact per line)
        ...           interface               (the module's .psm source)

then, per section:
        4             triple length           (u32 LE)
        8             bitcode length          (u64 LE)
        8             verify bitcode length   (u64 LE)
        ...           triple                  ("" for the host, else e.g. "x86_64-apple-macos")
        ...           bitcode                 (normal build)
        ...           verify bitcode          (--verify build)
```

**The metadata answers questions about the library without reading source.** It holds the module's header flags (`module prelude freestanding`) and one `lang <id> <name>` line per lang item it declares, so a build reads only the metadata to find what `==` or `??` needs, and the interface of a module only when something imports it. See [how the standard library is built](/runtime/standard-library).

**The interface section is source text, and that is not laziness.** Generic bodies must be instantiated against the importing program's concrete types, so the frontend still parses them; `HashMap<String, Int>` in an application cannot have been compiled into the library. Codegen suppresses the original non-generic definitions, which arrive instead from whichever code section the build selected.

**One code section per packaged target.** The section whose triple is empty is the host the toolchain was packaged on, which is how a build with no `--target` asks for it; a build with `--target T` takes the section named exactly `T` — the same split, and the same spelling, as `lib/runtime/` against `lib/runtime/<triple>/`. `tools/package.py --target T --sysroot T=<path>` adds both halves for `T`; a project toolchain built by `prismio build` carries the host section only. A `--freestanding` build for a triple a module was not packaged for compiles that module from its interface, with the program.

A target with runtime bitcode but no PLIB section is an installation error:

```text
ERROR: Prismio installation is incomplete or corrupted.
       Missing standard-library bitcode for x86_64-apple-darwin in .../stdlib/io.plib
       Reinstall Prismio and try again.
```

The reader validates magic, bounds every length, rejects two sections for one triple, checks that the recorded module name matches the import that asked for it, and requires the file to end exactly where the sections say it should — a truncated or extended PLIB is rejected rather than partly trusted. The section is chosen when the libraries are merged, not when the import is read, because that is when the build's target is settled.

## One producer

The compiler writes a whole PLIB in one process:

```bash
prismio build std/collections/map.psm --emit plib --module std.collections.map \
      [--target <triple>]... [--freestanding-target <triple>]... -o map.plib
```

Each section is the module's IR, emitted normally and under `--verify`, turned into the bitcode clang would write for that triple. A `--freestanding-target` gets a section only when the module's header says it is freestanding. `tools/toolchain_layout.psm` runs this for every module under `std/`, builds the runtime bitcode, and is what both a checkout's build and `tools/package.py` call.

Before 0.3 there were two producers, `tools/package.py` and the compiler's own C, held equal by a byte comparison. Source paths are still canonicalized with `realpath` before use: `clang -emit-llvm` records the source path in `source_filename`, so one file compiled through two spellings of its path produced two different `lang_runtime.bc`.

## How they reach the program

`merge_libraries_into_program` extracts the bitcode for the build's target from each registered PLIB, validates every runtime module, and hands the whole set to `ir_link_library_modules`, which parses and links them in a single LLVM context. Doing it one artifact at a time reparsed and reprinted the growing program per input — accidentally quadratic in serialization, with a large program crossing the text-IR boundary sixteen times before optimization ever started.

After the merge, imported definitions with no remaining IR users are deleted, and the sweep repeats because removing one wrapper can make its callees dead. Without that, whole-program bitcode would turn every executable into an export of the entire runtime surface.

**A workload's stubs win the link.** A workload build — the program AIF runs to measure a layout profile — must not reach the file system, the environment or its input, so `generateExternStub` (`src/ir/module.psm`) gives every extern the runtime does not provide a body that calls `rt_workload_stub`. Some of those names are the runtime's own capabilities, `read_file`, `proc_*` and `io_stdin_*`, and the runtime module defines them too. Two definitions of one name do not link ("symbol multiply defined"), and the driver fell back to the static profile with the generic "the workload failed to build": every workload that imported `std.fs` or `std.process` had been measuring nothing, and `std.io.input` would have made it every workload that reads input. `yield_to_workload_stubs` in `runtime/llvm-api-backend.c` runs on each runtime module before the link and gives any function the program has stubbed `available_externally` linkage, which says "this body is a copy of one defined elsewhere", so the linker keeps the program's stub and discards the runtime's body. The suite's workload test builds a variant that imports those modules.

There is no source fallback on this path and no environment variable that restores one. The obsolete `PRISMIO_INLINE_RUNTIME` is ignored.

## Changing the set

Adding or removing a runtime module touches three lists, and `tools/check_source_lists.py` is what keeps them in step:

1. `prismio_toolchain_files[]` in `runtime/build_driver.c`
2. `RUNTIME_SOURCES` in `tools/bootstrap.py`
3. `RUNTIME_MODULES` in `tools/toolchain_layout.psm`

Adding a standard-library module needs none of them — the layout tool walks `std/` — but it does need a packaged toolchain (`prismio build`) before a program can import it.

Removing a symbol that codegen emits is a different and sharper problem: it fails one generation later, in the compiler still emitting the call. See [Compiler host and promotion](/tooling/compiler-host-and-promotion) for the ABI handshake that makes that migration self-repairing.
