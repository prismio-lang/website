---
title: Optionals
description: T? is a T or none. A scalar's T? is a value that costs no allocation; a reference's is a nullable pointer. Testing, ??, expect, unwrapOr, containers and printing.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [optional, nullable, none, coalescing, expect, unwrapOr]
related: [language/types, language/conversions, language/structs, errors/optional-needs-unwrap, stdlib/option]
---

A lookup that may find nothing, a reading a sensor did not take, a number a user
may not have typed: each is a value that might be absent. Append `?` to its type
and the absence is part of the type, so the compiler makes every reader deal with
it.

<!-- prismio-check: pass -->
```prismio
import std.io

fn half(n: Int) -> Int? {
    if (n % 2 != 0) { return none }
    return n / 2
}

fn main() {
    let a = half(8)
    let b = half(7)
    println(a)                 // 4
    println(b)                 // none
    println(b ?? 0)            // 0
    if (a != none) {
        println(expect(a) + 1) // 5
    }
}
```

`T?` works for every number type, `Bool`, `Char`, a fieldless enum, `String`,
`Vec<T>`, a struct, and `Ptr`. It is the one spelling of "a `T` or nothing": there is
no separate `Option<T>`.

## Two representations, one surface

- **A scalar's `T?`** (a number, `Bool`, `Char`, a fieldless enum) is a present flag
  beside the value. It is copied like `T` and **never allocates**: `let b = a`
  copies, and `Vec<Int?>` stores 8 bytes an element.
- **A reference's `T?`** (`String`, `Vec<T>`, a struct, `Ptr`) is the pointer, and
  `none` is null. It owns what it points at, as `T` does.

Both are written, tested and unwrapped the same way.

## Making one

A `T` goes wherever a `T?` is expected, in a `let`, an assignment, a `return`, an
argument or a struct field. `none` is the absent value. `default` for a `T?` is
`none`.

```prismio
let count: Int? = 3
let missing: Int? = none
let message: String? = none
```

The annotation matters when the initializer is only `none`, which says nothing
about what it would have held.

A [conversion that can fail](/language/conversions) produces one: `300 as U8?` is
`none`, and `"42" as Int?` is 42. So does every [parse function](/stdlib/strings#parsing-and-formatting).

## Reading one

| Written | Answers |
|---|---|
| `o == none`, `o != none` | whether it is absent |
| `o ?? fallback` | the value, or `fallback` when it is `none` |
| `expect(o)` | the value, or a [panic](/language/error-handling#when-the-program-cannot-go-on) naming the line when it is `none` |
| `o.expect("message")` | the value, or a panic that prints `message` when it is `none` |
| `o.unwrapOr(fallback)` | the value, or `fallback`: `??` as a method call (for a number and a reference alike) |
| `a.matches(b)` | whether both have a value and the values are equal; `false` if either is `none` ([comparing two optionals](#comparing-two-optionals)) |

Comparing with `none` does not narrow the type: `expect` is still needed after
the test.

```prismio
if (candidate == none) {
    println("missing")
} else {
    let present = expect(candidate)
    println(present.value)
}
```

A field of a `T?` struct is not reachable until the optional is known to hold a value:

<!-- prismio-check: fail -->
```prismio
struct Item { value: Int }

fn read(item: Item?) -> Int {
    return item.value
}

fn main() -> Int { return read(none) }
```

Test it against `none` first, which [narrows](#narrowing) it, or write `expect(item).value`. And a `T?` is not a
`T`: `let n: Int = maybe` is refused. Take the value out with `expect`,
`unwrapOr`, or a comparison first.

## Comparing two optionals

`==` and `!=` between two optionals are a compile error. Two `none`s would be equal, so two lookups that both failed would count as the same answer. In a login check, that lets in a user whose password hash could not be computed against an account that has no hash:

<!-- prismio-check: fail -->
```prismio
fn hash(password: String) -> String? { return none }        // the hashing failed
fn storedHash(user: String) -> String? { return none }      // a locked account

fn mayLogIn(user: String, password: String) -> Bool {
    return hash(password) == storedHash(user)               // refused
}
```

`a.matches(b)` is `true` only when both have a value and the values are equal:

<!-- prismio-check: pass -->
```prismio
import std.io

fn hash(password: String) -> String? { return none }
fn storedHash(user: String) -> String? { return none }

fn main() {
    println(hash("secret").matches(storedHash("root")))     // false

    let count: Int? = 3
    println(count.matches(3))                               // true
    println(count.matches(none))                            // false
}
```

| `a`, `b` | `a.matches(b)` |
|---|---|
| both present, equal | `true` |
| both present, different | `false` |
| one is `none` | `false` |
| both are `none` | `false` |

It needs `T: Eq`: every scalar, `String`, tuples of `Eq` types, an enum without payloads, and your own type with an [`impl Eq`](/language/traits#the-standard-vocabulary). `x == none` and `x != none` are unchanged. When two `none`s really should count as equal, say so: `(a == none and b == none) or a.matches(b)`.

Generic code is the exception. `Eq` on a scalar `T?` treats two `none`s as equal, which is what lets `contains(none)` find one in a `Vec<Int?>`, so a `T: Eq` function given two absent `Int?`s answers that they are equal.

## None-coalescing

`a ?? b`, a value or a fallback, is `a` when it has a value and `b` when it is `none`. It reads left to right
and stops at the first value, so a chain is a list of places to look:

<!-- prismio-check: pass -->
```prismio
import std.io
import std.process

fn find(key: String) -> String? {
    if (key.equals("name")) { return "ada" }
    return none
}

fn fail(message: String) -> String {
    println(message)
    return ""
}

fn main() {
    println(find("name") ?? "anonymous")                // ada
    println(find("nickname") ?? "anonymous")            // anonymous
    println(find("nickname") ?? find("name") ?? "?")    // ada
    let port = process.env("PORT") ?? "8080"
    println(port)                                       // 8080 unless PORT is set
    println(find("name") ?? fail("never printed"))      // ada
}
```

- **The right side is a `T`, and the result is a `T`.** Or the right side is another
  `T?`, and the result stays one: `a ?? b ?? 0` is `a ?? (b ?? 0)`, and only the last
  fallback makes it a plain value.
- **The right side runs only when it is needed.** `fail("never printed")` above is not
  called, because `find("name")` has a value. That is what makes `value ?? computeDefault()`
  and `line ?? exit(1)` safe to write.
- **It binds looser than arithmetic and tighter than a comparison**: `a ?? b + 1` is
  `a ?? (b + 1)`, and `a ?? b == c` is `(a ?? b) == c`.
  A String result is the optional's own, or the fallback: it borrows from them as the
  result of any function that returns one of its arguments does.

Comparing two fallbacks is allowed, and means what it says: `(a ?? 0) == (b ?? 0)` treats an absent value as `0`, so two `none`s are equal. When that is not what you mean, use `a.matches(b)`.

## In containers, and printing

A scalar `T?` goes in a `Vec`, a slice, an array or a `HashMap` value like any
scalar, with no allocation per element. The standard library knows about it:
`contains`, `indexOf`, `sort` (`none` sorts first), `clone` and `pop` work on a
`Vec<Int?>`, and `println` writes the value or `none`.

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let mut readings: Vec<Int?> = [3, none, 1]
    readings.push(2)
    readings.sort()
    for r in readings {
        print(r)
        print(" ")
    }
    println("")                          // none 1 2 3
    println(readings.contains(none))     // true
    return 0
}
```

`Display`, `Eq`, `Ord` and `Copy` are implemented for every scalar `T?`.

## Linked data

A reference `T?` is how a struct refers to one of its own kind:

<!-- prismio-check: pass -->
```prismio
struct Node {
    value: Int,
    next: Node?
}

fn valueAfter(node: Node) -> Int {
    if (node.next == none) { return 0 }
    let next = expect(node.next)
    return next.value
}

fn main() -> Int {
    let tail = Node { value: 2, next: none }
    let head = Node { value: 1, next: tail }
    return valueAfter(head)
}
```

Constructing `head` moves the owned `tail` into its `next` field, under the
ordinary struct ownership rules.

## `expect`

`expect(o)` checks for `none` at run time and produces the value when it is
there. On `none` the program stops with `expect() called on a none value` and the
file and line. There is no catchable exception for it.

Use `expect` where the program's logic has already ruled absence out, or at a
deliberate fail-fast boundary. Where absence is normal, compare with `none` or
use `unwrapOr`.

`expect` borrows: inspecting a present value does not consume the optional.

## Ownership

Wrapping a move-only value in `T?` does not change its ownership. Storing it
still moves it:

<!-- prismio-check: fail -->
```prismio
import std.io

struct Item { value: Int }

fn main() -> Int {
    let item = Item { value: 4 }
    let optional: Item? = item
    println(expect(optional).value)
    return item.value
}
```

Creating `optional` moves `item`; the later read of `item` is refused.

## Taking the value out

`if let` and `let ... else` test an optional and name the value in one step, with no `expect` to write and no way to read an absent one:

```prismio
fn describe(k: Int) -> String {
    let n = name(k) else { return "none" }      // the rest runs only when there is a name
    if let m = nickname(k) { return n.concat(" (", m, ")") }
    return n
}
```

See [control flow](/language/control-flow#if-let-and-let--else) for the forms, `while let`, and the rule that a `let ... else`'s `else` has to leave the block.

## `match` on an optional

A `match` with a `none` arm and an arm that names the value, in either order, as a statement or as a value:

<!-- prismio-check: pass -->
```prismio
fn find(n: Int) -> Int? {
    if (n > 2) { return n * 10 }
    return none
}

fn main() -> Int {
    let big = match find(4) {
        none => 0
        v => v
    }
    return big - 40
}
```

The other arm may be `_` when the value is not needed. There are exactly two arms and no guard; it is the same test
and `expect` that `if let` writes.

## Narrowing

After a test against `none`, the optional reads as its value, with no `expect`: in the block of `if x != none`,
on the right of `x != none and ..`, in the `else` of `if x == none`, and for the rest of a block after
`if x == none { return .. }`. Assigning the variable, or declaring another of its name, ends it.

<!-- prismio-check: pass -->
```prismio
fn describe(o: Int?) -> Int {
    if (o == none) { return -1 }
    return o + 1
}

fn main() -> Int {
    let a: Int? = 5
    let mut total = 0
    if (a != none and a > 3) { total += a }
    return total + describe(a) - 11
}
```

`expect(x)`, `x ?? d`, `x == none` and the methods of an optional still read the optional itself.

## Results, and where `T?` stops

A `T?` says a value may be absent and not why. When the reason matters, return a
[`Result<T, E>`](/stdlib/option#result), and turn between the two with `ok()` and `err()` (a
`Result` to an optional) and `okOr(error)` (an optional to a `Result`). `?` on an optional in a function that
returns a `Result` is refused with that advice.

## Not in 0.3

- optional chaining such as `value?.field`: test with `!= none` and read through
  `expect`, or use `??`;
- a postfix force-unwrap such as `value!`: use `expect`;
- narrowing through a loop condition (`while x != none`), a field (`p.next != none`), or a global;
- `T??`, and `Channel<Int?>`: a channel carries references;
- a `HashMap` whose value is an owned `T?` (`String?`), for the reason a `HashMap`'s
  value may not be an owned type yet.
