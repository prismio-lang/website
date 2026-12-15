---
title: How the standard library is built
description: What the compiler knows about std, the module header and sealed folders, the lang-item table, the lazy prelude, and the tool that packages a toolchain.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [runtime, stdlib, packaging, compiler]
related: [runtime/library-artifacts, runtime/platform-and-packaging, compiler/imports-and-symbols, tooling/compiler-host-and-promotion, cookbook/add-a-runtime-or-stdlib-api]
---

The standard library is ordinary Prismio source in `std/`, and the compiler binary has no list of
what is in it. Three facts that used to be kept in the compiler now live beside the code they
describe:

| Question | Where the answer is |
| --- | --- |
| Where is `std.map.hash`? | Its path: `std/map/hash.psm`, or `stdlib/map/hash.plib` beside the running compiler |
| May a freestanding program import it? | The module's own header line |
| Which function does `??` call? | The `@lang("...")` marker on the declaration |

## Where `std` comes from

`std.*` resolves from one place, the `stdlib/` of the running compiler: `<compiler>/stdlib`
first (a project's profile directory, and a bare generation), then `<compiler>/../stdlib` (an
installed toolchain). It holds compiled `.plib` modules, or source that is compiled with the program. No
manifest key and no environment variable points anywhere else: a different library is a different
compiler.

- **A packaged toolchain** carries `.plib` files, so a program built inside a checkout reads them
  too. An edit to `std/` reaches programs after the next `prismio build`.
- **A bare generation** (`build/gen1`) has the source copied into `build/stdlib/` by
  `tools/bootstrap.py`.
- **Emitting the compiler's own IR** needs `std` as source, so the seed, a bootstrap generation and
  a fixpoint check run a copy of the compiler whose `stdlib/` is the tree's
  (`tools/source_toolchain.py`). A packaged compiler would emit declarations only.
- **A module compiled on its own** (`check --module std.map.hash`, `--emit plib`) reads its
  siblings from its own tree, not from the installed copy.

A change that needs new `std/` and new `src/` together cannot be built by an older compiler. Take it
with `prismio bootstrap --promote`.

## The module header

A module may begin with one header line:

```prismio
module freestanding             // links nothing
module freestanding(runtime)    // needs the runtime's allocator, no C library
module prelude freestanding     // may be named without an import
module part freestanding        // one file of a package: imported as the package
                                // no line: hosted, needs libc and an operating system
```

A module imports only modules that need no more than it does (`P1130`), and a `--freestanding`
program is refused a hosted library module (`P1094`). The flags are recorded in the PLIB's metadata,
so the check reads no source. The words are defined in `src/ast/module_header.psm`.

## Sealed folders

A path segment beginning with `_` limits who may import a module: only a module under the folder
that holds the `_` segment. `std._unicode.properties` is importable from `std.*` and from nowhere
else. A sealed module is not offered as an import fix or by completion.

`std.sys` is public but never suggested: importing it is a decision to reach into the machine.

## Lang items

The language needs some declarations from the library: `==` needs the equality trait, a map literal
needs a constructor. The compiler asks for each by an id, never by a module or a name:

```prismio
@lang("eq")
trait Eq {
    @lang("eq.eq")
    fn eq(self, other: Self) -> Bool
}
```

The ids are listed in the `LangItem` enum in `src/common/lang_items.psm`. The `@lang` tag takes one
nonempty string and is reserved for verified toolchain library source. When a program needs an item,
the compiler uses the PLIB metadata to load its module. If the library lacks the item, the compiler
reports the error where the program needs it.

| Id | Declared in | What needs it |
| --- | --- | --- |
| `eq`, `eq.eq` | `std.core.eq` | `==` on a type with an `impl Eq` |
| `ord`, `ord.cmp` | `std.core.ord` | `<` and the other comparisons |
| `iterator`, `iterator.has_next`, `iterator.next` | `std.core.iterator` | `for x in it` |
| `copy`, `copy.copy_of` | `std.core.copy` | a container that retains a value |
| `key`, `key.hash`, `key.eq` | `std.core.key` | `HashMap` and `HashSet` keys |
| `option_coalesce` | `std.core.option` | `a ?? b` |
| `result` | `std.core.option` | `?` and `Result` |
| `tuple2` to `tuple4`, `tuple2_new` to `tuple4_new` | `std.core.tuple` | `(a, b)` and its type |
| `vec_of`, `vec_filled` | `std.core.vec` | a vector literal; `Vec<T>.filled` for a non-scalar |
| `hash_map`, `map_new`, `map_from_entries`, `map_merge`, `map_key_at`, `map_value_at`, `map_count` | `std.map.hash` | map literals, `for (k, v) in m`, indexing |
| `hash_set`, `hash_set_new`, `hash_set_key_at` | `std.set.hash` | `HashSet` literals and iteration |
| `string_concat` | `std.string` | `+` on Strings and interpolation |
| `display`, `show`, `int_text`, `to_string` | `std.core.display`, `std.core.number` | formatting a user type or a wide number |
| `print_display`, `print_narrow` | `std.io.display`, `std.io.number` | the parts of `std.io` merged for a type the program writes, not a name it calls |
| `print`, `println`, `eprint`, `eprintln` | `std.io.output` | the print rewrites and their diagnostics |
| `asm`, `asm_read`, `asm_write`, `asm_ops`, `asm_ops_out` | `std.sys.asm` | inline assembly |
| `port_access` | `std.sys.port` | x86 port I/O |
| `c_string`, `function_address`, `offset_of`, `atomic_order` | `std.sys.raw` | the raw-memory forms the compiler lowers |
| `math_function` | `std.math` | the Float functions lowered to instructions |

Adding an item is a variant in the enum, the code that asks for it, and the marker on the library's
declaration. The marker is syntax, so a new one reaches `src/` only after a seed that parses it.

## Library privileges

Whether a file may use `__builtin_*` or raw pointer steps, and whether pruning, layout and overflow
checks treat it as the library, is decided by where it was read from, not by its name:
`fileFromLibraryRoot` and `fileHasIntrinsics` in `src/common/source_files.psm`. A program file named
`std.something` gets nothing.

## Lazy loading: the prelude and packages

A program reads a library module only when it needs it, in two ways:

- a module whose header says `prelude` (`std/core`, `std/map`, `std/string`, `std.unicode`) is
  read when a name it declares is looked up and nothing else answers it, with no import line;
- a directory of modules (`std.io`, `std.sys`, `std.task`) is a package, and a program's import of it
  reads only the parts declaring a name the importing file looks up. `module part` in a header means
  the file cannot be imported by its own name (`P1138`). Every part is recorded as imported, so
  visibility does not depend on which were read. A library module imports a part by name. A package
  of `prelude` parts (`std.string`) is read whole when imported, since syntax reaches it by no name.

The parser notes what each program file looks up (`src/common/prelude_needs.psm`): a call, a member, a
capitalised name, a name the file binds nowhere, and the syntax with no name of its own (`??`, `${}`, a
map or vector literal, a String used as more than an argument, a wide number). `driver/imports.psm`
then answers them. So:

- a program that names nothing from a module does not read it, and a program that only prints builds the
  same IR as before the input code moved into `std.io`;
- the program's own functions, types and traits win; a module that would bring in a type or trait the
  program declares is left out;
- a method name shared by unrelated types is answered by the modules of types the program writes;
- two parts add `print` overloads that no name asks for, so each carries a lang item and is merged for
  the trait or number type the program writes (`mergeCompanions`);
- a completion request (`check --complete`) reads every package whole.

`prismio library-modules` lists what can be imported from the library, for the language server.

The names come from the modules' interfaces; the compiler has no list of them
(`libraryPreludeModulesDeclaring`, `src/symbols/library.psm`). A project build has no setting for
the prelude yet.

## Packaging: `tools/toolchain_layout.psm`

A toolchain is a compiler plus `lib/` and `stdlib/`. One program builds both:

```text
toolchain_layout --compiler <prismio> --out <dir> [--target <triple>]...
                 [--sysroot <triple>=<path>]... [--freestanding-target <triple>]...
```

It writes:

```text
<out>/lib/runtime/<module>[.verify].bc    the runtime as bitcode
<out>/lib/runtime/<triple>/...            the same for each --target
<out>/lib/runtime/freestanding/           the sources --freestanding compiles
<out>/lib/toolchain.stamp                 what each artifact was built from
<out>/stdlib/<path>.plib                  std/, one PLIB per module, folders kept
```

`std/` is walked as a tree, and each module is compiled by
`<prismio> build <module> --emit plib --module <name>`. The stamp makes it incremental: an artifact
is rebuilt when its source, the compiler or the targets change. `PRISMIO_TOOLCHAIN_CACHE=0` rebuilds
everything and `PRISMIO_TOOLCHAIN_CACHE_TRACE=1` says what was reused.

The checkout runs it after building the compiler, from `build.ums`:

```ums
executable("prismio") {
    // ...
    after {
        run("toolchain-layout", "--compiler", output)
    }
}
```

`tools/package.py` runs the same program for a release. The compiler has no packaging code and no
knowledge that `std/` is special beyond resolving `std.*` from the library beside it.

## Generated modules

`std/sys/syscall.psm` (`tools/gen_syscalls.py`) and `std/_unicode/case.psm` and
`std/_unicode/properties.psm` (`tools/generate_unicode_tables.py`) are generated, committed, marked
`linguist-generated` in `.gitattributes`, and checked against their generators rather than produced
during a build.

## The old module paths

The modules that moved in 0.3 still resolve at their old paths for one release, with a warning
(`P1135`). The table is `renamedModules()` in `src/driver/imports.psm`; delete it in the release
after 0.3.
