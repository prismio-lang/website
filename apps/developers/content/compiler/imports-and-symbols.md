---
title: Imports, modules, and symbols
description: How the compiler turns several .psm files into one flattened program, resolves std.* from the library beside the compiler, and enforces public/private/internal visibility during lookup.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [imports, modules, symbols]
related: [compiler/frontend, compiler/semantic-analysis-and-types, compiler/diagnostics]
---

A Prismio program is rarely one file. Before semantic analysis can check a single call, it needs to know every declaration reachable from every file the program touches, which files are allowed to see which of those declarations, and where each one came from so a diagnostic can point at it. Building that is the job of import resolution: turn a graph of `import` statements into one flattened program, stamp provenance on every node, and enforce the visibility each declaration was written with.

Get this step wrong in either direction and a reader hits one of two confusing failures: a name that should exist reports `unknown function`, or a name the author marked private turns out to be reachable from somewhere it shouldn't be.

`src/driver/imports.psm` does this work, before semantic analysis runs. The entry file's own directory anchors ordinary dotted imports; canonical paths stop the same file loading twice, and memoized resolution handles cycles and diamond-shaped import graphs without re-parsing anything.

## See two files become one program

Given a library file and a program that imports it (two files, so neither compiles alone — `lib2.psm`):

```prismio
import std.io

public fn greet(name: String) -> String {
    return "hello, ".concat(name)
}
```

and `main.psm`, which imports it:

```prismio
import std.io
import lib2

fn main() -> Int {
    println(lib2.greet("prismio"))
    return 0
}
```

```bash
prismio run main.psm
```

```text
Built main
hello, prismio
```

Nothing here links `lib2.psm` as a separate object. Both files are parsed, and their declarations are merged into one **AST** (abstract syntax tree) before semantic analysis ever runs, so `main.psm` can call `greet` either qualified (`lib2.greet(...)`) or, since an import also brings a module's names in unqualified, as plain `greet(...)`. Only calls can be qualified this way — a type, enum, or global cannot be.

## What a visibility violation looks like

Function visibility defaults to **private**: no modifier and `private` are the same declaration. A helper you say nothing about is not part of your file's surface, so adding one cannot widen that surface by accident — the opposite of the opt-in scheme this replaced, where forgetting to mark something private was the mistake that leaked it.

Add a second, unmarked function to the library above and call it from `main.psm`:

```prismio
private fn secret() -> Int {
    return 42
}
```

```bash
prismio check main.psm
```

```text
error[P4001]: `secret` is private to the file that declares it
 --> main.psm:5:10
  |
5 |     lib2.secret()
  |          ^^^^^^
  note: mark it `public` to make it part of its module's surface, or `internal` to share it within its package
```

The note names both fixes: `public` opens the declaration to every file that imports it; `internal` opens it to the rest of its own package — the qualifier with its last dotted segment removed — without going fully public. [Modules and imports](https://docs.prismio.org/language/modules) is the user-facing reference for all three levels; this page is about how the compiler enforces them.

A struct or an enum is checked by the same test (`semaVisibleFrom`) but at the places a *type name* is written, not by overload resolution: `semaCheckTypeVisible` for an annotation, a variant construction, and the arm of a `match` that names a variant. It reports `` enum `Mode` is internal to the package that declares it `` with the note `write `public enum Mode`...`. The [frontend](/compiler/frontend) page lists each site and explains why a payload enum needs its marker copied across the desugar.

## Why a method works in a file that imports nothing

`"hello, ".concat(name)` compiles in `lib2.psm` even though that file imports only `std.io`. `concat` is a `public` method on `String`, declared in `std/string/`, and the string package's parts are `module prelude`: the compiler merges one when a name it declares is looked up and found nowhere else. A method is reached through its receiver's type, not through the calling file's import list, so no `import std.string` is needed (checked: `prismio check lib2.psm` exits 0).

Free functions do not get this. A file that calls `println` without `import std.io` is refused (`P4001`, "`println` is declared in `std.io`, which this file does not import"). Which names a file looks up is read from its tokens (`src/common/prelude_needs.psm`), so a method reached only through a type the file never writes is not looked up at all and fails as an unknown name. Free functions still require the calling file to import the module that declares them, even when another file imported it (see [imports are not transitive](https://docs.prismio.org/language/modules#imports-are-not-transitive)).

## Standard modules

`std.*` is not parsed from an ordinary relative path. It resolves from one place, the `stdlib/` beside the running compiler (`<compiler>/stdlib`, then `<compiler>/../stdlib`), which holds precompiled `.plib` modules whose interfaces the resolver reads, or, beside a bare generation, a copy of the source. A module's path is its location: `std.map.hash` is `map/hash.plib` there. Its header says what it needs, and every import of it is checked against that; a folder beginning with `_` is sealed to the library. [How the standard library is built](/runtime/standard-library) covers the headers, the lang items the compiler asks the library for, and the lazy prelude. When an unexpected standard module shows up, check `prismio --version`: it prints both the compiler and the resolved library location.

```bash
prismio --version
```

```text
prismio 0.3.0
llvm 23.1.5
compiler ~/prismio/.prismio/build/release
stdlib ~/prismio/.prismio/build/release/stdlib
```

A `.plib` that will not open at all — missing, incompatible, or corrupted — is a separate failure from a source file that is simply absent: it is an installation problem, not a typo in an import, so it gets its own code (`P1068`) telling the reader to reinstall rather than to go hunting through their own tree. An ordinary missing source file reports `P1001` instead: `cannot read imported module … : no such file …`.

## If you are changing the import resolver

### Flattening and names

Wildcard imports (`pkg.*`) include direct `.psm` children in deterministic sorted order — not recursive filesystem globbing. Duplicate declarations and invalid overload sets are only diagnosed once every participating file is known, since flattening has to finish first. Which file a declaration came from travels on the node itself as a file id into the diagnostics registry, together with the logical module path that file was imported by; that pair is what qualified calls, selective imports, and visibility checks are tested against.

### Import resolver call graph

`resolveImports(module, baseDir, entryPath)` creates the merged module and visited set, records the entry file, and calls `mergeModuleImports`. Each import is resolved before non-import declarations are appended, giving semantic analysis one program-wide declaration chain.

| Function | Responsibility |
| --- | --- |
| `moduleRelativePath` | Converts a dotted module name to the platform-neutral relative `.psm` path |
| `resolveUnder` | Joins and validates a candidate below a base directory |
| `importBaseDir` | Selects package-relative versus current-module search roots |
| `joinImportPath` | Builds the path for a specific module file |
| `joinImportDir` | Builds the directory used by package/module discovery |
| `libraryRoot`, `standardModulePath` | The `stdlib/` beside the running compiler, and a `std.*` module's file in it |
| `resolveImportPath` | Applies source-root, standard-library, and file-existence rules |
| `parseSource` | Reads one imported file, allocates its file id, lexes, and parses it |
| `mergeNamedModule` | Applies selective/qualified import behavior and records selection metadata |
| `mergePackageImport` | Discovers package members through `list_modules` and merges them deterministically |
| `importMemoKey` | Produces the identity used to break repeated and cyclic traversal |

`appendStatement` preserves source order, while `hasNamedTopLevel` and `sameTopLevelName` prevent accidental duplicate declarations from being silently merged. The visited key describes the resolved file/import selection, not only the written spelling, so two relative paths that resolve to the same file cannot be parsed twice under different names.

### Symbol identity and lookup

After the merge, `indexModuleDeclarations` records named top-level nodes. `semaCacheFunctionSymbols` computes the final linkage identity for each function before call checking. `semaFunctionSymbol` combines source name, parameter signature, specialization, and owning trait/implementation context; `semaMangleType` provides an unambiguous type fragment rather than relying on human display text.

`semaFindFunctionOverload` filters candidates in this order: active import selection, visibility from the call file, name/qualifier, arity, exact/coercible parameter types, generic applicability, and default-literal score. It records the chosen emitted symbol on the call node, and a later backend lookup should use that recorded symbol instead of repeating overload resolution.

Module visibility is handled by `semaFileQualifier`, `semaModuleWithLeaf`, `semaModuleDeclares`, `semaQualifierNamesModule`, and `semaDeclVisibleFrom` (the three levels: `0` public — everywhere; `1` private — the declaring file, and the default; `2` internal — the declaring package). `semaNoteTraitQualifiers` brings trait method candidates into scope only when the relevant trait/module import makes them visible. Symbols themselves are managed under `src/sema/symbols.psm`; add names there only after import resolution has established the declarations that can participate.

Add resolver tests for relative and standard imports, duplicate textual paths, cycles, package ordering, selective imports, local shadow attempts, same-name declarations in separate modules, private/internal/public access, ambiguous overloads, default numeric literals, and diagnostics that point at the importing site rather than only at the imported file.
