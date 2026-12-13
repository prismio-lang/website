---
title: Modules and imports
description: Resolve Prismio 0.4 dotted file imports, wildcard imports, cycles, and declaration names.
status: stable
version: "0.4.0"
lastUpdated: "2026-12-11"
tags: [modules, imports, name-resolution]
related: [guides/modules, specification/name-resolution, package-manager]
---

Imports combine multiple `.psm` files into one compilation. An import path is resolved beneath the entry source file's directory—not relative to every importing file and not through a package registry. Dots become path separators and `.psm` is appended.

```prismio
import syntax.token
import syntax.*
```

Imports are top-level declarations. They do not introduce runtime operations, and imported files do not become first-class module objects.

`std.io` is an ordinary import, so a program that names no I/O carries none — which is what lets a target with no stdout link at all. What the language's own syntax uses, `Vec` and `T?` among it, [needs no import](/language/prelude). `std.*` modules differ from application modules only in where they are found: they ship with the compiler, in the `stdlib/` beside it, rather than being resolved beneath the entry file.

## Dotted file imports

For `src/main.psm`, `syntax.token` resolves to `src/syntax/token.psm`. `syntax.*` imports direct `.psm` files in `src/syntax/`, sorted by path. It is not recursive.

For example:

```text
src/
├── main.psm
└── syntax/
    ├── parser.psm
    ├── token.psm
    └── internal/
        └── cursor.psm
```

From `src/main.psm`:

- `import syntax.token` resolves `src/syntax/token.psm`;
- `import syntax.parser` resolves `src/syntax/parser.psm`;
- `import syntax.*` includes `parser.psm` and `token.psm` in sorted path order;
- the wildcard does not recursively include `syntax/internal/cursor.psm`.

Import `syntax.internal.cursor` explicitly when it is needed.

Every import has one of four shapes, and each says what it reaches by how it is written:

| Written | Brings in |
| --- | --- |
| `import syntax.token` | one file |
| `import {parser, token} from syntax` | [the files you name](#import-groups) in one directory |
| `import syntax.*` or `import * from syntax` | [every file](#wildcard-imports) directly in one directory |
| `import std.string.trim` | [one declaration](#selective-imports) inside a file |

## Module headers

A module may begin with one line that says what it needs to run:

| Header | The module |
| --- | --- |
| `module freestanding` | needs nothing: no C library, no allocator |
| `module freestanding(runtime)` | needs the Prismio runtime's allocator, but no C library or operating system |
| `module part …` | is one file of a library package: a program imports the package (`std.io`), never the file |
| no header | is hosted: it may use the C library and the operating system |

```prismio
module freestanding

import std.sys
```

A module can import only modules that need no more than it does, so a `module freestanding` file that imports a hosted one is refused where the import is written (`P1130`). This is how the standard library says which of its modules a [freestanding program](/guides/freestanding) may use, and a module of your own can make the same promise.

In a freestanding module, untagged functions are available in both modes. The
[build-mode tags](/language/tags#build-mode) restrict individual functions while keeping
the module importable in both modes.

## Sealed folders

A folder whose name begins with `_` is private to its parent. Only modules under the folder that contains it can import what is inside, so `app.net._wire.frame` is importable from `app.net.*` and from nowhere else:

```text
error[P1122]: `app.net._wire.frame` is sealed inside `app.net`
```

The rule is read off the path, so the import line itself shows which side of the boundary it is on.

## Library packages

The toolchain provides `std` as an implicit package. Its `build.ums` declares the public modules, and
the same export list drives imports and editor suggestions. Implementation modules outside that
list are private to the standard library (`P1160`).

A standard-library import names a domain, `import std.io` or `import std.task.poll`. Only the parts of
it the file uses are read. Naming a part is refused, with the import to write:

```text
error[P1138]: `std.io.input` is part of `std.io`: import `std.io`
```

A path that names neither a module nor a declaration is refused too:

```text
error[P1137]: there is no module `std.nothing`, and `std` declares no `nothing`
```

## A flattened declaration space

Imported syntax trees are flattened into one program before semantic analysis. This means declarations are not selected through a module namespace at use sites. The resolver memoizes files, so cycles and diamond-shaped dependency graphs do not repeatedly merge the same source.

Suppose `syntax/token.psm` declares `struct Token`. After import, callers write `Token`, not `syntax.token.Token`. Types are referenced by their declaration name alone.

Function calls are the exception, and the only one: an import path may qualify a call. See [module qualifiers](#module-qualifiers).

Flattening also means declarations from different files can conflict. Two functions with the same name and parameter types are rejected (`P4001`); functions that differ in their parameters form an overload set. Struct and enum names must be unique across the program, including between a struct and an enum. A duplicate is rejected with `P1150`, with a note pointing to the first declaration.

## Module qualifiers

A call may be written with the import path of the module that declares it. The qualifier is the path exactly as it is imported — `std.string`, not the file's leaf name and not the directory it happens to occupy on disk.

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string

fn main() -> Int {
    print(std.string.trim("  padded  "))
    return 0
}
```

Qualifying is optional. An import still brings its declarations into the program unqualified, so `"  padded  ".trim()` remains correct and is the usual spelling. A qualifier is worth reaching for when two modules declare the same function name, which flattening would otherwise make ambiguous.

Only the full path resolves. A leaf alone is not a qualifier, because leaves are not unique — a source tree may hold several files named `types.psm`.

<!-- prismio-check: fail -->
```prismio
import std.io
import std.string

fn main() -> Int {
    print(string.trim("  padded  "))
    return 0
}
```

The compiler reports ``unknown identifier `string` `` for it today and does not yet name the module you probably meant, so when a qualifier is unknown, check the `import` lines first.

Qualifiers apply to calls only. A type, a global, or an enum variant cannot be qualified.

## Visibility

A function declaration may carry one of three modifiers. **Without one it is private**, visible only inside the file that declares it.

| Modifier | Visible in |
| --- | --- |
| `public` | everywhere |
| `private` | the file that declares it — the default, so writing it is optional |
| `internal` | the package that declares it — its import path minus the last segment |

<!-- prismio-check: pass -->
```prismio
import std.io

// Part of this module's surface: callable from a file that imports it.
public fn doubled(x: Int) -> Int { return x * 2 }

// Explicitly private. Identical in effect to writing no modifier at all.
private fn scale(x: Int) -> Int { return x * 3 }

// No modifier, so private too -- a helper this file keeps to itself.
fn tripled(x: Int) -> Int { return scale(x) }

fn main() -> Int {
    print(doubled(4))
    print(tripled(4))
    return 0
}
```

`private` is enforced against the declaring **file**, so a sibling file in the same directory cannot call it. `internal` is enforced against the declaring **package**: `store.index` and `store.cache` may call each other's `internal` functions, and a module outside `store` may not.

A module's surface is the part of it someone wrote `public` on. Adding a helper cannot widen that surface by accident, because a helper you say nothing about is not part of it — which is the whole reason the default is this way round and not the other.

Two declarations do not take the default:

- **`main`** is the program's entry point and is found by the driver rather than by a call, so a modifier on it changes nothing.
- **A method in an `impl Trait for Type` block** is public unless it says otherwise. Implementing a trait is a promise made to everyone who can see the trait, and a private `eq` would satisfy the conformance check and then be unreachable from the generic code that conformance exists to serve. A method in a plain `impl Type` block takes the private default like any other `fn`.

Modifiers apply to `fn`, `extern fn`, a method inside an [`impl` block](/language/methods#visibility-on-methods) -- a method *is* a free function whose first parameter is the receiver, so the marker means the same thing there -- and to [global `let`s](/language/variables#global-bindings), [structs and their fields](/language/structs#visibility), and [enums](/language/enums#visibility). A global with no marker stays open to every file; a struct and an enum are `internal` and a field `private` unless marked. A modifier on a `trait` or an `impl` block is rejected rather than accepted and ignored: neither has a visibility of its own, and the functions inside them carry theirs.

## Selective imports

`import std.string.trim` brings in one name rather than the whole module.

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string.trim

fn main() -> Int {
    println("  hello  ".trim())
    return 0
}
```

Whether a trailing segment names a module or a name inside one is decided by resolution rather than by the grammar. The full path is tried as a file first, and only when there is no such file is the last segment treated as a selected name in its parent -- so `std.string.trim` would mean the module `std/string/trim.psm` if that file existed.

Select several names with one import each. An [import group](#import-groups) selects files, never declarations, so braces keep one meaning. A name the file did not select is not in scope in that file, even though the merge still places every declaration of the module into one flat program:

<!-- prismio-check: fail -->
```prismio
import std.io
import std.string.trim

fn main() -> Int {
    println("shout".toUpper())
    return 0
}
```

The diagnostic is `unknown function`, not a visibility error. The name was never brought into this file, so the fix is to add it to the import rather than to change a modifier in the file that declares it.

Selection is per importing file. A module that imports `std.string` wholesale keeps every name in it, whatever another file selected from that same module, and this holds even though the module itself is merged only once.

## Import groups

`import {…} from <directory>` imports several files that sit in one directory:

<!-- prismio-check: pass -->
```prismio
import {io, math} from std
import {poll} from std.task

fn main() -> Int {
    let mut words: Vec<String> = ["  b ", "a"]
    words.sort()
    println(words[1].trim())
    return 0
}
```

Each entry is exactly the import its own line would be, so `import {io, math} from std` is `import std.io` and `import std.math`. An entry can carry its own [alias](#import-aliases): `import {decode, encode as enc} from protocol`.

### The directory first

A group can also start with `from`, which puts the directory before the names it holds:

<!-- prismio-check: pass -->
```prismio
from std import {io, math}
from std.task import {poll}

fn main() {
    let mut words: Vec<String> = ["  b ", "a"]
    words.sort()
    println(words[1].trim())
}
```

`from std import {io, math}` and `import {io, math} from std` are the same statement: both give the same imports, entries take an `as` alias in either, and the two orders can be mixed in one file. `from <directory> import *` is likewise `import * from <directory>`. Only the grouped and the wildcard forms exist, since `from std import io` would be a third spelling of `import std.io`:

```text
error[P3201]: a `from` import names its modules in a group, or all of them: `from std import {io, string}` or `from std import *`
```

An entry names a **file**, never a declaration. `import std.string.trim` already selects a name, and braces that selected files in one place and declarations in another would be one spelling for two jobs:

<!-- prismio-check: fail -->
```prismio
import {sleep} from std.time

fn main() -> Int { return 0 }
```

```text
error[P1072]: an import group names modules, and `std.time.sleep` is a declaration inside `std.time`
  note: select a declaration with its own import: `import std.time.sleep`
```

The entries are siblings, so a dotted entry is rejected too; a nested directory is its own group. So are an empty group, `as` after the directory (an alias names one module, so it goes on an entry), and the path-first spelling `import std.{io, math}`, which the error rewrites for you.

`from` is only special in these positions. A variable or function named `from` elsewhere means what it always did.

## Wildcard imports

`directory.*` discovers direct `.psm` children and merges them in sorted path order. `import * from directory` is the same import with the directory last, the order an [import group](#import-groups) uses. Sorting makes discovery deterministic for a fixed file tree, but programs should not depend on declaration order for semantics that the language does not guarantee.

Wildcard imports are useful for a directory whose direct children intentionally form one unit. They can also make changes less visible: adding a new `.psm` file changes the program without editing the importer. Prefer explicit imports where dependency review matters.

<!-- prismio-check: fail -->
```prismio
import missing.module

fn main() -> Int { return 0 }
```

Compilation fails if the resolved source file does not exist or cannot be read.

## Cycles and repeated imports

The loader memoizes resolved files. In a diamond graph, a shared file is merged once. A cycle does not repeatedly expand forever.

Memoization prevents duplicate loading; it does not create partially initialized runtime modules because imports are a compile-time source merge. Normal semantic rules still reject conflicting declarations across the resulting program.

## Name resolution consequences

- Imported types and functions are referenced by their declaration names.
- A call may additionally be qualified by the declaring module's import path.
- Local bindings use lexical scope and can shadow outer locals.
- Overloaded functions share a name only when signatures remain distinguishable.
- `private` and `internal` restrict which files may call a function; without a modifier it is callable everywhere.
- File names do not declare namespaces on their own; the import path is the qualifier.

See [name resolution](/specification/name-resolution) for the compiler-derived lookup rules.

## Import aliases

`import <path> as <name>` gives a module a second, shorter name to qualify with.

<!-- prismio-check: pass -->
```prismio
import std.io as io
import std.string as str

fn main() -> Int {
    io.println(str.length("abcd"))
    return 0
}
```

The alias is a **second** name, not a replacement. `import std.io` already brings the module's public names in unqualified, and `as` does not switch that off; what it adds is a short qualifier. The real import path keeps working too, so `std.io.println(x)`, `io.println(x)` and a bare `println(x)` all reach the same function.

That matters exactly when the bare name is taken. A file that declares its own `print` shadows the imported one for unqualified calls — and the alias is how the imported one stays reachable:

<!-- prismio-check: pass -->
```prismio
import std.io as io
import std.string

// This file's own `print`. Unqualified `print(...)` here means this one.
fn print(value: String) -> Int {
    return value.length
}

fn main() -> Int {
    let n = print("abcd")     // the local one: 4
    io.println(n)             // std.io's, reached through the alias
    return 0
}
```

An alias is scoped to the file that writes it: aliasing `std.io` as `io` in one file says nothing about any other. Four spellings are rejected rather than accepted and ignored:

| Written | Rejected because |
| --- | --- |
| two `as` names alike in one file | the second would resolve by merge order, which is not readable from the source |
| `import pkg.* as name` | a wildcard brings in every module in the package and an alias can only name one |
| `import std.string.length as len` | `as` names a module, and that path names a declaration inside one |
| an alias a module in the project already answers to | `name.f(x)` would have two meanings, and the alias would silently win |

## Imports are not transitive

An import brings in the module it names and nothing else. If `a` imports `b`, a file that imports `a` does **not** get `b`'s names:

<!-- prismio-check: fail -->
```prismio
import std.fs

fn main() -> Int {
    // `std.fs` uses `std.time` for a file's times, but this file must import it itself.
    sleep(Duration.fromMillis(1))
    return 0
}
```

The diagnostic names the module to add, since an import is not transitive.

A library function that nothing in the program imports gets the same answer. The compiler looks the name up in the standard library, so a file that calls `println` with no `import std.io` at all is told which import to add, and an editor offers it as a quick fix:

```text
error[P4001]: `println` is declared in `std.io`, which this file does not import
  note: add `import std.io`
```

When two library modules declare the name and neither imports the other (`min` is in `std.math` and the Vec library), the error lists both and offers no fix, since only you know which one you mean.

What a file can call is what that file's own imports say it can, which is readable from the top of the file rather than from its dependencies' dependencies. Two things are deliberately outside the rule, because no import could ever have made them legal:

- **Methods.** A method comes with its receiver's type, so `"a".concat(b)` needs no import of `std.string` — the same way an inherent method in Rust or a member function in Kotlin comes with the type.
- **Sibling modules in one package.** `store.index` and `store.cache` reach each other without ceremony, which is the same scope `internal` already means.

## Project layout guidance

Place an executable entry file near the root of the source tree, group related files in subdirectories, and use dotted explicit imports for stable dependencies.

```text
src/
├── main.psm
├── model/
│   ├── request.psm
│   └── response.psm
└── protocol/
    ├── decode.psm
    └── encode.psm
```

From `src/main.psm`:

```prismio
import {request, response} from model
import {decode, encode} from protocol
```

## Not implemented

Prismio has no re-exports. A module that imports another does not pass those names on to *its* importers — see [imports are not transitive](#imports-are-not-transitive) — so a composition root that only re-imports its parts gives its own importers nothing. Name the modules you use.

Visibility extends to globals, structs, struct fields and enums. Qualifiers do not extend to types, enums or globals.

A function with the same name and parameter types as another is an error (`P4001`); functions with different parameters form an overload set. A duplicate struct or enum name is an error (`P1150`).

The [package manager](/package-manager) has a manifest and a lockfile but no registry, and a resolved path dependency is not yet on the import search — so vendor source below the entry root. External C-compatible libraries are linked through compiler options and declared with `extern fn`; that mechanism is independent of source imports.
