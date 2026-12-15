---
title: Tags
description: The built-in @tags - deprecation and API lifecycle, warning levels, inlining and loop hints, @noalloc and @symbol - with their targets and arguments.
status: experimental
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [tags, deprecated, unroll, vectorize, noalloc, inline, nodiscard, symbol]
related: [language/functions, language/annotations, language/ffi]
---

A **tag** is `@name` written above a declaration, or in front of a loop or an `if`. It is information
about code: a note for the reader, a hint to the optimiser, or a check the compiler makes. Most tags leave what a program computes unchanged. The build-mode tags below select which function
definitions a build includes.

Tags are new in 0.3.

<!-- prismio-check: pass -->
```prismio
import std.io

@deprecated("use total")
fn sum(values: Vec<Int>) -> Int { return total(values) }

@inline(always)
fn square(x: Int) -> Int { return x * x }

fn total(values: Vec<Int>) -> Int {
    let mut result = 0
    @unroll(4)
    for value in values {
        result = result + square(value)
    }
    return result
}

fn main() -> Int {
    let values: Vec<Int> = [1, 2, 3]
    println(total(values))
    return 0
}
```

## Rules

- A tag goes on its own line above what it tags. `prismio fmt` moves it there.
- Names are one lowercase word. Arguments are positional or named, positional first:
  `@unroll(4)`, `@vectorize(width: 8)`.
- Every tag is built in. An unknown name, a tag on the wrong thing, a wrong argument, a tag written
  twice and two tags that contradict each other are all errors. There are no user-defined tags.
- `@` followed by a name is a tag. A name followed by `@` is a [loop label](/language/control-flow).

## Build mode

In a module headed `module freestanding` or `module freestanding(runtime)`, an untagged function
is available in both hosted and freestanding builds. Put `@hosted` or `@freestanding` on a
top-level function or inherent method to restrict it to that build mode.

Two definitions with the same signature can use opposite tags:

```prismio
module freestanding

@hosted
public fn batchSize() -> Int { return 64 }

@freestanding
public fn batchSize() -> Int { return 16 }
```

The compiler chooses the active declaration before overload resolution. An untagged definition
conflicts with a tagged definition of the same signature in the mode both support. The compiler
points to both definitions and suggests a tag if each build should use a different one.

The module header still governs imports and the freestanding allocator tier. The freestanding
build checks shared function bodies for dependencies such as libm. Use `@hosted` when the function
needs such a dependency. A call to that function in a freestanding build then gives an
availability error at the call.

## Toolchain library tags

Starting in 0.4, `@lang("id")` identifies a toolchain library declaration the compiler
uses for a language feature. For example, `@lang("eq")` marks the trait used by `==`.
The tag is reserved for toolchain library source. See the [language-item reference](https://developers.prismio.org/runtime/standard-library#lang-items).

## API lifecycle

These go on a declaration other code can name: a function (also generic and `export`), method,
property, `struct`, field, `enum`, variant, field of a struct-like variant, `codeset`, `trait`, trait
method, associated type or constant, global `let`, `extern fn` and `extern let`. A parameter, a
generic parameter, a local, an expression, a statement, an `import`, an `impl` block and a member of a
trait implementation are refused. For a trait implementation, tag the member in the `trait`; calls to
each implementation then report it.

| Tag | Effect at each use |
|---|---|
| `@deprecated`, `@deprecated("use total")` | warning `P4117` with your message |
| `@unavailable("removed: use total")` | error `P4120`: the name stays and explains itself |
| `@experimental` | warning `P4118`, unless the build passes `--experimental` |
| `@since("0.4")` | no diagnostic; shown when an editor hovers the name |

Nothing is reported inside a declaration that carries the same mark, so an old API can keep calling
its own old parts. This includes the methods of a deprecated type. A whole module cannot be tagged.

<!-- prismio-check: fail -->
```prismio
@unavailable("removed: use total")
fn sum() -> Int { return 0 }

fn main() -> Int { return sum() }
```

## Dropped results

`@nodiscard` on a function or method warns (`P4119`) when a call is a statement of its own and its
result is thrown away. Binding it with `let` uses it. It is only reported for functions that carry
the tag; an optional or `Result` return is not special without it.

## Warning levels

`@allow(name)`, `@warn(name)` and `@deny(name)` set the level of a warning inside one declaration.
The innermost declaration wins. `deny` makes the warning an error that keeps its code. The names are
`deprecated`, `experimental`, `nodiscard`, `modifier` (an old modifier spelling), and the codes
`P4003`, `P5003`, `P5004` and `P5007`.

<!-- prismio-check: pass -->
```prismio
@deprecated
fn old() -> Int { return 1 }

@allow(deprecated)
fn main() -> Int { return old() - 1 }
```

## Function hints

| Tag | Meaning |
|---|---|
| `@inline` | worth inlining; a hint |
| `@inline(always)` | inlined into every caller |
| `@inline(never)` | never inlined |
| `@hot` | runs often |
| `@cold` | runs rarely; never inlined |
| `@noreturn` | never returns to its caller, which is checked |

The old spellings before `fn` (`inline(always)`, `noinline`, `hot`, `cold`, `noreturn`) still work
for one release and warn with the replacement. See [inlining](/language/functions#inlining).

## Unchecked indexing

An index into an `Array<T, N>` or a `[T]` is compared with the length. `@unchecked` above a function or in front of a
loop, and `unsafe { ... }` as a statement, leave that compare out. An index out of range there is undefined, as in C.
See [unchecked indexing](/language/unchecked-indexing) for what stays checked, an example, and when it is worth it.

## Loop and branch hints

| Tag | Where | Meaning |
|---|---|---|
| `@unroll(n)`, `@unroll(full)`, `@unroll(never)` | a loop | how much to unroll; `n` from 2 to 1024 |
| `@vectorize(never)`, `@vectorize(width: n)` | a loop | whether to vectorise, and how wide; `n` is a power of two from 2 to 1024 |
| `@interleave(n)` | a loop | how many copies of a vectorised loop to interleave |
| `@likely`, `@unlikely` | an `if` | which way the condition usually goes |

A hint is a request. Measure: on an Apple M-series machine, `@vectorize(width: 16)` and
`@interleave(8)` each made an integer array sum about twice as fast as the default,
`@unroll(4)` halved the time of a scatter write, and `@vectorize(never)` and `@unroll(never)` made
the same kinds of loop several times slower. `@likely` and `@unlikely` produced **no measurable
difference** in the kernels tried.

<!-- prismio-check: pass -->
```prismio
fn main() -> Int {
    let mut total = 0
    @vectorize(width: 8)
    @interleave(2)
    for i in 0..<1000 { total = total + i }
    @likely
    if (total > 0) { return 0 }
    return 1
}
```

## Tests

`@test` marks a function `prismio test` runs, and `@expect` code the checker must reject. Both are described
under [testing](/language/testing).

## `@noalloc`

`@noalloc` on a function or method is an error if the function, or anything it calls, allocates.
Frame storage is not an allocation; heap and arena values are. The check also refuses what it cannot
see into: a foreign function (except a short list of C and runtime functions that never allocate), a
`spawn` and a call through a `dyn` object. It runs with the memory analysis, so `prismio build`
reports it and `prismio check` does not.

<!-- prismio-check: pass -->
```prismio
@noalloc
fn middle(n: Int) -> Int {
    let mut values: Array<Int, 8> = default
    for i in 0..<8 { values[i] = i + n }
    return values[4]
}

fn main() -> Int { return middle(0) - 4 }
```

`println` of a `String` allocates the line it writes, so it is refused.

## `@symbol`

`@symbol("name")` on an `extern fn` calls a C function under a different Prismio name.

<!-- prismio-check: pass -->
```prismio
@symbol("abs")
extern fn magnitude(value: Int) -> Int

fn main() -> Int { return magnitude(-3) - 3 }
```

The symbol may not already be declared with a different signature.
