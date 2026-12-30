---
title: Package manager
description: The UMS manifest, project commands, path dependencies and the lockfile in Prismio 0.3, and what a registry would still add.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [package-manager, registry, dependencies, manifest, lockfile]
related: [language/modules, guides/modules, roadmap]
---

Prismio 0.3 has a **manifest**, a **lockfile**, and **local path dependencies**. It has **no registry**, so a dependency that does not name a local path cannot be fetched.

## Commands

Every command below reads `build.ums`, found at or above the working directory,
and writes to `.prismio/build/<profile>/`.

| Command | Does |
|---|---|
| `prismio init [name]` | scaffold a project here, or in a new directory |
| `prismio build [--release] [target...]` | build every target except tests, or the ones named |
| `prismio run [--release] [target] [-- args...]` | build, then run the executable target |
| `prismio test [--release] [test...]` | build and run the `test(...)` targets, or the ones named |
| `prismio clean [--release]` | remove this profile's build output |
| `prismio <name> [args...]` | run a command the manifest declares |

A project command is the same command with **no source named**. `prismio build`
builds the project; `prismio build src/main.psm` builds that one file and needs no
manifest at all. A word that does not end in `.psm` names a target, so
`prismio build server` builds the target called `server`.

Everything after `--` belongs to the program `run` starts, exactly as typed, and
`run` exits with the program's own status:

```bash
prismio run -- --port 8080 "a file.txt"
```

## Profiles

A profile is a named set of build settings, and each builds into its own directory under `.prismio/build/`. A build uses
the `debug` profile unless you ask for another: `--release` is `--profile release`, `--profile <name>` picks any profile
the manifest declares, and `build { defaultProfile = release }` changes what no flag means. Giving two different profiles is an
error.

| Profile | Optimization | Debug info (`-g`) | Overflow checks |
|---|---|---|---|
| `debug` | `none` (-O1) | yes | yes |
| `release` | `performance` (-O3) | no | no |

`optimization` is the one setting that decides how hard the compiler works, and debug information no longer changes it:

| `optimization` | Level | Meaning |
|---|---|---|
| `none` | -O1 | Only the cheap, debugger-friendly optimizations |
| `size` | -Os | Smaller code where it costs little speed |
| `minSize` | -Oz | Smallest code, speed second |
| `balanced` | -O2 | A middle road |
| `performance` | -O3 | Run-time speed first |

A `profiles` block changes what a profile sets, and declares profiles of your own. A profile of your own says where it
starts with `inherits`, then lists what differs:

```ums
build {
    defaultProfile = debug
}

profiles {
    debug {
        overflowChecks = false
    }

    releaseSize {
        inherits = release
        optimization = size
    }
}
```

`prismio build --profile releaseSize` builds the second. A profile name is letters and digits, starting with a lowercase
letter, at most 32 characters. Inheritance may chain; a cycle, an unknown profile and a custom profile with no `inherits`
are each an error.

Overflow checks apply to your code, not to the standard library, which is
written against wrapping arithmetic and is built the same way in every profile.

`strictFloat = true` in a profile keeps every float add in source order, as
`--strict-float` does: a loop that sums floats then gives the same bits as a
sequential sum, and runs at the speed C++ and Rust give it. It is off by default.
See [`--strict-float`](/compiler/cli#build-options).

### Words, not strings

A setting that takes one of a few fixed values is written as a bare word: `optimization = size`,
`runtime = none`, `codeModel = kernel`. The qualified form (`OptimizationPolicy.size`) works too. Manifests written for
0.2 with a string (`runtime = "none"`) still build, with a warning, and `prismio fmt --fix --write build.ums` rewrites them. The
string form is removed in 0.4. These words belong to the language, so a `const` or `enum` of your own cannot be named
`none`, `size`, `performance` or any other variant.

A profile is named the same way, `defaultProfile = release` and `inherits = release`, and editors complete the names the
manifest declares. A quoted name is an error, and `prismio fmt --fix build.ums` rewrites it.

### Formatting a manifest

`prismio fmt build.ums` lays a manifest out the way `prismio fmt` does a program: four spaces, one blank line between
top-level blocks, a list on one line when it fits in 100 columns and one item per line, with a trailing comma, when it
does not. Comments stay where you wrote them. `--check` and `--write` work as for source, a folder also stands for the
`build.ums` in it, and a manifest that does not parse is refused and left alone. The `authors` list is the exception:
two or more names are always one per line, a single name stays as you wrote it, and there is no trailing comma.

```bash
prismio init hello
cd hello
prismio run
```

That writes four files and nothing else:

```
hello/
├── build.ums
├── .gitignore          # .prismio/
├── AGENTS.md           # what a coding assistant should know (0.4)
└── src/
    └── main.psm
```

`init` refuses if `build.ums` already exists, and never rewrites a `.gitignore`, `AGENTS.md`
or `src/main.psm` it did not create.

### Targets that are already built

`prismio build` and `prismio run` do not build a target again while nothing it was built from has changed. The line
says so:

```text
Up to date .prismio/build/debug/app
```

A target is built again after a change to any of these: a source or compiled module it imports, the list of modules in
a directory it imports from, a native source or a header one includes, a response file, a library or linker input,
`build.ums`, the profile, the compiler, a `PRISMIO_*` or SDK environment variable, or the output itself. Its `after`
steps run either way. A target is always built when the build printed a warning (so the warning is not lost), when the
project has dependencies, and when the program declares a workload to measure. `PRISMIO_BUILD_CACHE=0` builds every
target, and `PRISMIO_BUILD_CACHE_TRACE=1` prints why each one was or was not built.

A project with several targets builds them at the same time, one per processor, when the targets are independent executables: no dependencies, no library targets and no `after` steps. `PRISMIO_BUILD_JOBS=1` builds one at a time, and any other number sets the limit. A failure stops further targets from starting. This is not in a released compiler yet.

## Tests

A `test(...)` target is a program. With [`@test` functions](/language/testing) it gives one test for each of
them; without any, the program is one test and **passes when it exits 0**.

```ums
targets {
    executable("hello") {
        entry = "src/main.psm"
    }

    test("parser") {
        entry = "tests/parser.psm"
    }
}
```

```
$ prismio test
running 3 test(s)
  ok    parser.readsANumber
  ok    parser.refusesAnEmptyInput
  skip  parser.readsUnicode  (waiting on the lexer)
2 passed, 0 failed, 1 skipped
```

`prismio test` exits non-zero when any test fails, so it works as a CI step. Every test is built and run even
after one fails, and a target that does not compile is reported as a failed test rather than ending the run. A
name picks a test target; a name that is no target picks the tests whose names contain it. Each test runs with
the project root as its working directory, so a fixture path in a test is relative to `build.ums`.
`prismio build` does **not** build test targets.

## The manifest

`build.ums` is the required description of a project. Running `prismio build`
with no source argument finds the nearest ancestor manifest, validates it, and
builds each target into `.prismio/build/<profile>/`.

```ums
project {
    name = "app"
    version = "0.1.0"
    prismio = "0.1"
}

targets {
    executable("app") {
        entry = "src/main.psm"
    }
}

dependencies {
    implementation("json", "1.2.0", "../json")
}
```

The explicit form still works and ignores the manifest entirely:

```text
prismio build src/main.psm -o app
```

That is single-file mode, not an implicit project. A directory becomes a
Prismio project by having `build.ums`, just as a Cargo project is identified by
its manifest.

Every block, key and call the manifest accepts, with its defaults and every
error code it can report, is in the
[manifest reference](https://developers.prismio.org/tooling/build-manifest). The
`P10xx` errors the commands themselves report are in the
[diagnostic codes](/compiler/diagnostics#driver-and-project-codes-p10xx).

## Constants and the manifest in code

A manifest can name a value once and use it everywhere, with `const` and `enum`:

```ums
const MAJOR = 0
const VERSION = "${MAJOR}.2.0"

enum Channel { STABLE = "stable", BETA }
const CHANNEL = Channel.BETA

project {
    name = "app-${CHANNEL}"
    version = VERSION
    prismio = "0.1"
}
```

A name stands for its value anywhere a value is written, and `${NAME}` inside a
string is replaced by it (`$$` is a literal `$`). An enum fixes the set of values
a name may take: `Channel.GAMMA` is an error, where a typo in a plain string would
not be. The `toolchain` block takes literals only.

Your program reads the same `project` values with `import build`, with nothing to
generate and nothing that can go stale:

```prismio
import build

fn main() -> Int {
    println("${BUILD_NAME} ${BUILD_VERSION}")
    return 0
}
```

`BUILD_NAME`, `BUILD_VERSION`, `BUILD_VERSION_MAJOR`, `BUILD_VERSION_MINOR`,
`BUILD_VERSION_PATCH`, `BUILD_PRISMIO`, `BUILD_DESCRIPTION`, `BUILD_LICENSE`,
`BUILD_LICENSE_FILE` and `buildAuthors()` are available; `import
build.BUILD_VERSION` takes one. The
[manifest reference](https://developers.prismio.org/tooling/build-manifest#using-the-manifest-from-code)
lists each with its type.

## C code and native libraries

A target can compile C sources of its own and link them into the executable.
The `native` block names them and the flags they compile with; the `link` block
names what the executable links.

```ums
targets {
    executable("app") {
        entry = "src/main.psm"
        native {
            source("c/codec.c", "c/util.c")
            include("c/include")
            define("CODEC_FAST=1")
            flag("-Wall")
        }
        link {
            library("z")
            search("vendor/lib")
            file("vendor/lib/libextra.a")
        }
    }
}
```

Each source is compiled with the toolchain's clang at `-O2` (`-g` too, in a
profile with debug info) and cached by content: an unchanged source, with its
headers and flags unchanged, is not compiled again. Only C sources are accepted.
A Prismio function calls the C one through an `extern fn` declaration, or through a module made from its header: `zlib = header("zlib.h", link = "z")` in `dependencies` ([how that works](/guides/calling-c#let-prismio-read-the-header)). [Calling C from Prismio](/guides/calling-c) walks through a complete project and shows when the cache rebuilds a source.

| Declaration | Meaning |
|---|---|
| `source("a.c", ...)` | C files to compile and link, in order |
| `include("dir")` | a header directory (`-I`) |
| `define("NAME=1")` | a preprocessor definition (`-D`) |
| `flag("-Wall")` | any other compiler flag |
| `responseFile("flags.rsp")` | compiler flags from a file, one per line |
| `link { library("z") }` | a system library (`-lz`) |
| `link { search("dir") }` | a library directory (`-L`) |
| `link { file("x.a") }` | an exact object or library file |
| `link { framework("Security") }` | a framework (macOS only) |
| `link { responseFile("link.rsp") }` | linker arguments from a file |
| `link { script("kernel.ld") }` | a linker script (`-T`), freestanding targets |
| `link { arg("-z") }` | one linker argument, as written |

A response file is how a manifest uses flags another tool computed, such as
`pkg-config` output, without writing one machine's paths into `build.ums`.

Two target properties go with native code. `runtime = none` leaves out the
Prismio runtime the toolchain installs, for a program whose C provides every
runtime function itself. `exportDynamic = true` makes the executable's own
symbols visible to code it loads while running.

A target with no operating system under it adds `freestanding = true`, `triple = "aarch64-unknown-none-elf"`, `features = "-neon,-fp-armv8"`, `codeModel = "kernel"` and `noRedZone = true`; each is optional, and `triple` also builds a hosted cross target. See [freestanding programs](/guides/freestanding).

The Prismio compiler is built exactly this way. Its repository's `build.ums`
lists the compiler's C runtime and backend as `native` sources, declares
`runtime = none` because it carries the runtime from its own checkout, and
links LLVM through response files. Nothing about the compiler is built into the
toolchain you install.

### A project's own compiler

A first `toolchain` block names a compiler the project builds for itself, which
is how the Prismio repository works on its own compiler:

```ums
toolchain {
    host = ".prismio/build/debug/prismio"
}
```

Once that compiler exists, the installed `prismio` forwards every command in the
project to it. It forwards only to a compiler **this machine built**: building
it records the file's identity beside it, and a file that does not match — one a
cloned repository brought with it, or one changed since — is never run, not even
for `prismio --version` or an editor's `check`. The global compiler serves the
project instead, with warning `P1077`, until `prismio build` builds the
project's compiler. The path must be under `.prismio/`.

## Project commands

A `commands` block declares commands the project owns. Each is a name, an
optional `description`, and one or more steps run in declaration order; the
command stops at the first step that fails.

```ums
commands {
    command("dist") {
        description = "Package a release archive"
        build("app")
        run("tools/package.py", "--out", "dist", args)
    }
}
```

`prismio dist` then runs it, and `prismio dist --keep-symbols` passes
`--keep-symbols` through. Two step forms:

**`build("target")`** builds a declared target and takes nothing else.

**`run(subject, "arg", ...)`** runs one thing, and works out how from the
subject:

| Subject | What happens |
|---|---|
| a declared target | it is built, then executed |
| a `.py` file | run under this host's Python |
| a `.psm` file | compiled into the profile's `tools/` directory, then executed |

Anything else is a manifest error rather than a guess, because the toolchain has
to know how to start what it is given. A `.psm` tool is not a declared target and
does not become one: a target is something the project builds every time, a tool
is something it runs when asked.

**`shell("program", "arg", ...)`** starts any other program, and its portability
is yours. A program written with a path separator resolves against the project
root; a bare name is looked up on `PATH`. Despite the name, no shell is involved,
so a shell builtin or a script needs its shell named: `shell("sh", "-c", "...")`,
or `shell("cmd", "/c", "...")` on Windows. That is why `run` exists and why the
Prismio repository's own tools are Python.

**No step goes through a shell.** Every argument is passed to the program exactly
as written: `$(...)`, backticks, quotes and backslashes are text, never syntax.
Every step starts in the project root, whichever directory you ran the command
from, because the paths in `build.ums` are written relative to it. If a step
fails, the command stops and exits with that step's exit status. The bare word
`args` splices in whatever the user typed after the command name, keeping its
position among the fixed arguments; it is the only identifier a step argument
accepts.

Built-in commands win. A manifest that names one of `init`, `build`, `run`,
`test`, `clean`, `check`, `bootstrap` (removed, and still reserved), `fmt`, `aif`, `dump-ast` or `runtime-hash`, or a
name ending in `.psm`, is rejected when it loads, so a project cannot quietly
redefine what `prismio build` means, and a future release adding a verb fails
loudly rather than silently taking one over. A command name starts with a letter,
a digit or `_`.

A `build` step may not name the `toolchain.host` target: the rebuilt compiler is
promoted by the global parent only after the process exits, so later steps in the
same command would still be running the previous one.

## Dependencies

A dependency takes a name and a version constraint, and optionally a third argument: a **local path**.

| Form | Meaning |
| --- | --- |
| `implementation("json", "1.2.0", "../json")` | path dependency — resolves to that directory |
| `implementation("json", "1.2.0")` | registry dependency — fails, there is no registry |

Scopes are `implementation`, `api`, and `testImplementation`.

A path is resolved against the directory holding `build.ums`, not against the working directory. Those differ whenever you run `prismio build` from a subdirectory, and resolving against the working directory would make one manifest mean different things depending on where it was invoked.

A path that does not name an existing directory is an error (`UMS2210`), and the directory is **not** created for you.

A dependency with no path reports `UMS2211` and names the third-argument form as the fix. This is the one step with nothing behind it: the dependency is modelled, validated, and written to the lockfile exactly like a path dependency, and only the fetch is missing.

## The lockfile

Resolution writes `prismio.lock` beside `build.ums` before it reports any failure, so the file describes the attempt rather than only the successes. A project that declares no dependency gets no lockfile.

```text
# prismio lockfile v1
# generated from build.ums; paths are relative to it
# scope	name	constraint	source	resolved
implementation	json	1.2.0	path	../json
implementation	http	2.0.0	registry	-
```

One row per declared dependency, in manifest order, tab-separated. Paths are written relative to the manifest with `/` separators, so the file reads the same on every machine. An unresolved dependency is written with `-` rather than omitted, so the row count matches the manifest and a failed fetch is visible in a diff instead of absent from one. Check it in: it exists to be reviewed.

## Not implemented

There is no registry, so no package identity beyond a name, no version *solving* (a constraint is recorded, not satisfied), no integrity verification, no binary dependencies, no offline cache, and no workspace with multiple projects.

A resolved path dependency is recorded but is **not yet added to the import search**, and a build that declares one says so (`P1081`). Importing modules from one is still done by vendoring the source beneath your entry module and using dotted imports. Wiring resolution into module resolution is the next step, not part of 0.1.

Do not use a third-party manifest format as though it were part of Prismio.
