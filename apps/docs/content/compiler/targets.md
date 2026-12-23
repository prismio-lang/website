---
title: Compiler targets and platforms
description: Supported host platforms, LLVM target behavior, and experimental WebAssembly status for Prismio 0.3.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [compiler, targets, windows, macos, linux, wasm]
related: [start/installation, compiler/cli, guides/freestanding, roadmap]
---

The Prismio compiler and bootstrap pipeline are continuously exercised on:

- Windows
- macOS
- Linux

These are native host/build workflows: the configured LLVM/Clang toolchain lowers Prismio-generated LLVM IR to the host object format and links the platform runtime.

## What native support means

For the 0.3 release, native support means CI can set up the pinned toolchain, bootstrap compiler generations, run the compiler/test suite, and link representative programs on these operating systems.

It does not imply:

- a stable binary distribution/update channel;
- one long-term Prismio ABI;
- source compatibility with every system C library;
- availability of every foreign dependency;
- cross-compilation from every host to every target; or
- identical linker flags and executable suffixes.

The host LLVM/Clang toolchain performs native object generation and linking. Platform support means the compiler suite runs in CI; it does not yet guarantee a long-term binary ABI, stable distribution channel, cross-compilation SDK, or identical availability of every foreign library.

## Bare metal

A target triple whose operating system is `none`, such as `aarch64-unknown-none-elf` or `i686-unknown-none-elf`, builds a program for a machine with nothing under it. Pass `--freestanding`; the installed runtime and the C library are not linked, and the image is static, linked by lld. AArch64 and 32-bit x86 are exercised in the test suite, which boots a kernel for each under QEMU. x86_64 generates code but is not booted, and RISC-V is not among the backends the compiler links. See [freestanding programs](/guides/freestanding).

## Oldest supported systems

A program runs on older systems than the one it was built on:

| Platform | Programs you build | The compiler itself |
| --- | --- | --- |
| macOS | macOS 11.0 or newer | macOS 14.0 or newer |
| Windows | no Visual C++ redistributable needed | no Visual C++ redistributable needed |
| Linux | the glibc of the machine that linked it | the glibc of the machine that built the release |

**macOS.** A program is built for macOS 11.0, whatever version you build it on. To choose another
version, set `MACOSX_DEPLOYMENT_TARGET` when you build, as you would for clang:

```bash
MACOSX_DEPLOYMENT_TARGET=13.0 prismio build main.psm -o app
```

The compiler needs macOS 14.0 because the LLVM it contains does.

**Windows.** Programs link the C runtime statically, so a copy runs on a machine that has never
had Visual Studio installed.

**Linux.** A binary needs a glibc at least as new as the one it was linked against, so build a
program you distribute on the oldest distribution you support. Programs link `libm` and
`libpthread` explicitly, so they also link on distributions whose glibc predates 2.34, such as
Ubuntu 20.04, Debian 11 and RHEL 8.

`Isize`, `Usize`, and pointer-shaped layout follow the target pointer width. Struct padding/alignment and foreign ABI details also depend on target/backend rules. Use exact-width integers for portable persisted or network data.

## LLVM requirement

LLVM 23.1.5 is the pinned backend line. A platform's default Clang may use another LLVM IR dialect/version and is not automatically interchangeable. The repository setup scripts identify the correct toolchain.

## Which targets `--target` accepts

The compiler contains three LLVM backends: **AArch64**, **X86** (32- and 64-bit) and **WebAssembly**. `--target` names a triple of one of those families, for example `x86_64-apple-macos`, `aarch64-unknown-linux-gnu` or `wasm32`. Any other triple, such as `riscv64-unknown-linux-gnu`, stops with `unknown target triple`. Linking only those three is what keeps the compiler near 67 MB rather than 129 MB, and a program built with it is no larger or slower for it. A target is added in the compiler's source, not by a setting.

## WebAssembly

There are two WebAssembly targets, for two different hosts. Both are **Experimental**, and a release carries everything they need: no `clang`, LLVM or SDK has to be installed.

| Target | Runs in | Standard library | Build with |
|---|---|---|---|
| `wasm32-unknown-unknown` | a browser or Node | what needs no operating system: `Vec`, `String`, `HashMap`, maths | `--freestanding` |
| `wasm32-wasip3` | a WASI 0.3 host such as `wasmtime` | files, printing, arguments, the clock and tasks | a normal build |

**For the web**, `export fn` is what JavaScript calls and your own `extern fn` is what it supplies. See [WebAssembly](/guides/freestanding#webassembly).

```bash
prismio build sum.psm --freestanding --target wasm32-unknown-unknown -o sum.wasm
```

**For WASI**, an ordinary program builds as it is:

<!-- prismio-check: pass -->
```prismio
import std.io
import std.platform

fn main() -> Int {
    if (platform.isWASI) { println("hello from WebAssembly") }
    return 0
}
```

```bash
prismio build hello.psm --target wasm32-wasip3 -o hello.wasm
wasmtime run -W component-model-threading=y --dir . hello.wasm
```

`wasmtime` is not part of Prismio. The `-W component-model-threading=y` flag is needed because tasks switch cooperatively, and `--dir .` lets the program open files in the current directory.

Limits:

- A WASI program cannot start other processes.
- A browser module has no `print`, files, clock or tasks, and no generated JavaScript.
- `F128` does not link on either target, and a `Vec` cannot hold `I128` or `U128` on any target.
- A C file of your own (`--native`) needs a `clang` that can target WebAssembly. Apple's cannot.

`platform.current` answers [`Platform.Web` or `Platform.WASI`](/stdlib/platform).

## Cross-compilation

Naming an LLVM target is only one component of cross-compilation. A complete supported toolchain also needs the correct runtime build, linker, system libraries or SDK, target ABI settings, packaging, and CI coverage.

Android, iOS, and polished cross-compilation toolchains are **Coming Soon**. LLVM's ability to name a target is not by itself a Prismio platform-support promise.

## Portability checklist

- Avoid target-sized values in stable file/network formats.
- Keep FFI declarations target-specific where headers differ.
- Do not assume struct or enum ABI stability across versions.
- Run generation and regression tests on every claimed native platform.
- Treat WebAssembly behavior as experimental.
- Record host, target, compiler, LLVM version, and link command in bug reports.
