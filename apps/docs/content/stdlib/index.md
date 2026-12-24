---
title: Standard library status
description: Prismio's standard library, module by module, how it is laid out, and what is still planned.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [standard-library, runtime, status, modules]
related: [stdlib/io, stdlib/fmt, stdlib/strings, stdlib/math, stdlib/time, stdlib/filesystem, stdlib/vec, stdlib/map, stdlib/mem, stdlib/raw, stdlib/option, language/modules, language/prelude, roadmap]
---

The standard library ships with the compiler and is locked to its version: `std.*` always comes from
the library of the compiler you are running. A module's path says what it is for.

## No import

What the language's syntax uses is [always there](/language/prelude):
[`String`](/stdlib/strings) and its [Unicode](/stdlib/unicode) methods, [`Vec`](/stdlib/vec),
[`HashMap`](/stdlib/map), [`T?` and `Result`](/stdlib/option),
[tuples](/stdlib/tuple), and the core traits, [`Display`](/stdlib/fmt#display) included.

## One import each

| Import | Covers |
| --- | --- |
| [`std.io`](/stdlib/io) | printing, and standard input: `println`, `readLine()`, `readInt()`, `tokens()`, `readBytes()` |
| [`std.net`](/stdlib/networking) | TCP listeners and streams that suspend inside a task, with timeouts (experimental) |
| [`std.task.poll`](/stdlib/poll) | waiting on standard input and a child's pipes at once, with a timeout |
| [`std.fs`](/stdlib/filesystem) | files, directories, paths, `readLines`, `metadata`, and `File` for bytes |
| [`std.process`](/stdlib/process) | arguments, environment variables, the process id, starting other programs |
| [`std.math`](/stdlib/math) | Float and integer math, and every numeric type's limits |
| [`std.random`](/stdlib/math#random-numbers) | seeded random numbers: `Rng.seeded(42)`, `range`, `nextFloat` |
| [`std.time`](/stdlib/time) | `Instant`, `Duration`, `unixTime()`, `sleep` |
| [`std.mem`](/stdlib/mem) | `Buffer`, a byte buffer with typed reads and writes; `alloc`, `realloc` and `free`; `Arena` |
| [`std.term`](/stdlib/term) | terminal colours and styles |
| [`std.json`](/stdlib/json) | reading and writing JSON |
| [`std.platform`](/stdlib/platform) | the target's operating system and architecture |
| `std.sys` | [volatile and atomic access](/stdlib/raw), [port I/O](/stdlib/port), [inline assembly](/stdlib/asm), errno and [system calls](/stdlib/syscall) |

## How it is laid out

- **An import names a domain.** `import std.io` is all of `std.io`; `std.io.input` is not a module a
  program imports, and writing it is `P1138`.
- **Maps and sets have a package each.** `std.map` holds the maps and `std.set` the sets; today each has
  its hash table. `HashSet` needs `import std.set`; `HashMap` needs no import.
- **Only what a file uses is read**, so an import costs nothing for the parts it does not name.
- **`std.sys`** reaches into the machine. Importing it is a decision, so the compiler never suggests
  it for an unknown name.
- **The toolchain manifest defines public imports.** Modules outside the export list,
  including the Unicode and formatting implementations under `std.internal`, are private
  to the standard library.
- **Each module's [header](/language/modules#module-headers)** says whether it runs with no operating
  system. A `--freestanding` program may import the modules that do.

### Modules that moved in 0.3

| 0.2 | 0.3 |
| --- | --- |
| `std.input` | `std.io` |
| `std.poll` | `std.task.poll` |
| `std.raw`, `std.asm`, `std.port`, `std.syscall` | `std.sys` |
| `std.option`, `std.tuple`, `std.vec`, `std.eq`, `std.ord`, `std.copy`, `std.key`, `std.default`, `std.display`, `std.number_text` | no import: remove the line |

The old paths still resolve for one release, with a warning.

## Output

`String`, `Int`, `Float`, `Bool` and `Char`, their optionals, wide numbers and any type with a
[`Display`](/stdlib/fmt#display) print with `import std.io`, several values to a call. There is no
writer protocol and no formatted-output mini-language. Files, whole, appended to, or
[a line at a time](/stdlib/filesystem#reading-a-file-a-line-at-a-time), and directories are
[`std.fs`](/stdlib/filesystem).

## Imports

`std.io` is an ordinary import: a program that prints nothing carries no I/O, which is what lets a
target with no standard output link at all. A missing import is reported by name:

```text
error[P4001]: `println` is declared in `std.io`, which this file does not import
  note: add `import std.io`
```

A packaged toolchain installs the library as compiled `stdlib/**/*.plib` modules beside the compiler.
A PLIB carries the module's interface, because a generic body has to be compiled against your concrete
types, together with its compiled code, which is merged into your program before optimisation.

## Built into the compiler

The compiler provides these itself:

- Explicit `drop` and checked `expect`
- [`panic`, `unreachable`, `assert` and `exit`](/language/error-handling#when-the-program-cannot-go-on), which stop the program with a message and its source location, or with a status of your choosing
- `Vec<T>`'s core: the empty literal `[]`, `Vec<T>.withCapacity(n)`, `Vec<T>.filled(n, x)` for a scalar `T`, indexing, `for x in v`, the methods `push`, `set`, `replace`, `swap`, `insert`, `reserve`, `truncate` and `clear`, and the properties `length`, `capacity`, `first`, `last`, `isEmpty` and `isNotEmpty`
- a Slice's and a DataView's `length`
- the [`default`](/language/variables#default-values) value of any type that has one

## Collections

`Vec<T>` is built into the compiler: the methods that store an element or read its size are compiled
straight to runtime calls, which is why the surface above needs no import. A non-empty literal and the
other methods (`get`, `contains`, `indexOf`, `pop`, `removeAt`, `extend`, `sort` and the rest) come from
[the Vec library](/stdlib/vec). [`HashMap<K, V>`](/stdlib/map) and `HashSet<K>` are written in Prismio over
`Vec`.

For boxed struct elements, `items.replace(index, value)` replaces and reclaims the old element when the
compiler can prove `items` is still an unobserved local Vec. A prior element read, Slice construction, or
arbitrary borrowing call closes that capability. `items.set(index, value)` remains the general
conservative replacement operation.

**`Vec<T>`, `HashMap<K, V>` and `HashSet<K>` are the collections.** Not available yet, and planned:
`VecDeque<T>`, a sorted map, a priority queue, a linked list and the chunked `Vec<T, N>`.
[What each missing collection is, and what to use until it ships](/language/arrays-and-lists#not-available-yet).

## Not available yet

There is no `std.concurrency`: `spawn`, `join`, `Task<R>` and `Channel<T>` are
[language features](/language/concurrency) rather than a library. [Networking](/stdlib/networking) is
TCP only; DNS, UDP, TLS and HTTP do not exist yet.

## Foreign extensions

Programs can declare C-compatible symbols with `extern fn`. It is the escape hatch for platform services
the standard library does not cover, **not** the way to reach the Prismio runtime: files, input, clocks,
arguments and string operations are covered by the modules above, which carry the ownership contracts so
applications do not have to.

An `extern fn` with no contract has unknown provenance: the analysis widens it to Shared, the result gets
no owner, and it leaks. Worse, `produce(...)` on a function that returns a borrowed pointer hands that
pointer to the deallocator. See the [contract table](https://developers.prismio.org/runtime/supported-surface#writing-an-extern-contract) on the developer portal.

## Stability rules

- Use only documented public operations and shipped modules.
- Treat internal runtime declarations as implementation details unless explicitly documented.
- Keep FFI wrappers small and target-tested.
