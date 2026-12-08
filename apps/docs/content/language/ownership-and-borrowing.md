---
title: Ownership and borrowing
description: Move-only values, default borrows, sink transfers, inout mutation, drop, and loop restrictions in Prismio 0.3.
status: stable
version: "0.3.0"
lastUpdated: "2026-11-10"
tags: [ownership, borrowing, move, sink, inout]
related: [language/functions, language/annotations, specification/memory-model, errors/use-after-move]
---

Ownership determines which binding is responsible for move-only data and when an operation may read, mutate, transfer, or destroy it. Prismio 0.3 applies these checks without source-level reference syntax.

Strings, lists, and structs are move-only. Optional wrappers around owned reference-shaped values preserve that ownership. Scalars, raw pointer values, fieldless enums, and arrays of a known length are copied as values in the current model. A `[T]` parameter is the exception among arrays: it is a view of the caller's array, so a store through it writes the caller's elements — see [copies and views](/language/arrays-and-lists#copies-and-views).

| Operation | Copy value | Move-only value |
| --- | --- | --- |
| Assign to a new owned binding | copy | move |
| Pass to an ordinary parameter | copy | borrow |
| Pass to `sink` | copy-like call value | move |
| Pass to `inout` | mutable access | exclusive mutable borrow |
| `drop(value)` | rejected | consumes owned value |

The compiler tracks a move-only binding and rejects later reads after ownership transfers.

## Moves

Assignment to a new owned location moves a string, list, or struct:

<!-- prismio-check: fail -->
```prismio
import std.io

struct Record { id: Int }

fn main() -> Int {
    let first = Record { id: 3 }
    let second = first
    println(second.id)
    return first.id
}
```

The initializer for `second` transfers the record. The original `first` binding remains in lexical scope, but its state is moved and it cannot be read.

Moves also occur when a value is stored into an owning struct field, inserted into an owning list, passed to a `sink` parameter, or explicitly dropped. `mut` controls reassignment; it does not make a moved value readable again.

## Borrow by default

Passing a move-only value to an ordinary parameter borrows it. The caller can use the value after the call.

<!-- prismio-check: pass -->
```prismio
struct Box { value: Int }
fn read(box: Box) -> Int { return box.value }

fn main() -> Int {
    let box = Box { value: 7 }
    let first = read(box)
    let second = read(box)
    return second - first
}
```

The signature contains no `borrow` keyword for ordinary Prismio functions. Borrowing is the default parameter behavior for move-only values, and the caller writes no `&` operator.

A borrowed parameter may inspect its value and pass another borrow to an ordinary parameter. It cannot transfer ownership into a new owning location, send the value to `sink`, or call `drop` on the borrowed owner.

This call-scoped rule is narrower than a general reference/lifetime system: there is no reference type, and no lifetime is written. A borrow that has to be kept goes in a [borrowing field](#borrowing-fields).

## Transfer with sink

A `sink` parameter takes ownership. Assignment into another owned location and insertion into an owned list can also move a value.

<!-- prismio-check: fail -->
```prismio
struct Box { value: Int }
fn take(sink box: Box) -> Int { return box.value }

fn main() -> Int {
    let box = Box { value: 7 }
    take(box)
    return box.value
}
```

The final read is rejected as a use of a moved value.

A consuming function should use `sink` even if its current body only reads the value. The signature is the caller-visible ownership contract and leaves the callee free to store or destroy the value later without silently changing call-site semantics.

<!-- prismio-check: pass -->
```prismio
struct Packet { code: Int }

fn release(sink packet: Packet) -> Int {
    return packet.code
}

fn main() -> Int {
    let packet = Packet { code: 5 }
    return release(packet) - 5
}
```

## Mutate with inout

An `inout` parameter is an exclusive mutable borrow. Mutations are visible to the caller, which retains ownership. Because the callee may change the value, the caller must be allowed to: the argument is a `let mut` binding, or an `inout` parameter of the caller's own.

<!-- prismio-check: pass -->
```prismio
struct Box { value: Int }
fn bump(inout box: Box) { box.value = box.value + 1 }

fn main() -> Int {
    let mut box = Box { value: 9 }
    bump(box)
    return box.value - 10
}
```

An `inout` call is synchronous and call-scoped in the current language. There is no first-class mutable-reference value that can escape the function. The compiler uses the parameter mode to reject operations inconsistent with the borrow.

## Owned fields and collections

Building an aggregate transfers its move-only components into the aggregate:

```prismio
struct Envelope { body: String }

let text = "payload"
let envelope = Envelope { body: text }
```

After construction, `envelope` owns the string and `text` is moved. Similarly, `items.push(value)` moves a move-only element into the Vec. `items[i]` is a view that follows borrowing behavior for owned elements in the current compiler; there is no general move-out iterator.

A borrowed value cannot be put into a place that owns it. Storing an ordinary or `inout` parameter, or a field reached through one, in a struct literal, field, element or module-level value is an error ([`P4134`](/errors/move-from-borrow#storing-a-borrowed-value-p4134)). A `Vec` or struct field of a `Vec` element belongs to the element, so moving one out is an error too ([`P4140`](/errors/move-from-borrow#a-field-of-a-vec-element-p4140)).

Be explicit about ownership at API boundaries. A read-only helper should accept an ordinary parameter. A state-changing helper should use `inout`. An operation that takes responsibility for storage or destruction should use `sink`.

## Borrowing fields

A struct field can borrow instead of own. `borrow name: T` holds a value someone else owns and only reads it; `borrow mut name: T` may also change it. The struct releases nothing of what the field holds, and giving the field a value does not move it.

<!-- prismio-check: pass -->
```prismio
import std.collections.vec

struct Report {
    borrow limits: Vec<Int>      // read
    borrow mut found: Vec<Int>   // appended to
}

fn check(report: Report, value: Int) {
    if (value > report.limits[0]) { report.found.push(value) }
}

fn main() -> Int {
    let limits: Vec<Int> = [10]
    let mut found: Vec<Int> = []
    let report = Report { limits: limits, found: found }
    check(report, 4)
    check(report, 40)
    return found.length - 1
}
```

`borrow mut` takes only what could be passed `inout` at that point: a `let mut` binding, an `inout` parameter or another `borrow mut` field. Through `borrow` nothing can be changed, including a field of a borrowed struct or a name given the value:

<!-- prismio-check: fail -->
```prismio
import std.collections.vec

struct Report { borrow limits: Vec<Int> }

fn raise(report: Report) {
    report.limits.push(20)
}

fn main() -> Int { return 0 }
```

The field's type is a `Vec`, an enum or a struct held by pointer; a number or a `String` is copied, so it needs no borrow, and a generic struct cannot declare one yet. A struct with a borrowing field is a view, as a struct holding a `Slice` is: it cannot go into a global, a `Vec`, a channel or a task, it cannot outlive what it borrows, and it cannot be used after that is moved or reassigned. The same holds for a name given a value read through it. What the field reaches cannot be stored in a place that owns it; keep a `.clone()`.

## Drop

`drop(value)` explicitly consumes a currently owned move-only value. Dropping a borrowed value, a copied scalar/array, or an already moved value is rejected.

<!-- prismio-check: pass -->
```prismio
struct Resource { handle: Int }

fn main() -> Int {
    let resource = Resource { handle: 3 }
    drop(resource)
    return 0
}
```

`drop` communicates early end of ownership to the compiler/runtime. It is not a destructor method dispatch, and user-defined destructor declarations are not available in 0.1.

## Scope exit and cleanup

The compiler and runtime manage supported move-only values at scope exit according to current lowering and allocation-inference decisions. A value already moved or dropped must not be destroyed again.

A value produced by a call and consumed directly as an argument -- `simulate(band(x))` -- has no name to hang a scope-exit release on, so it is released immediately after the enclosing call returns. That is the same point a borrow ends: the callee borrowed it for the duration of the call and the caller remained its owner throughout. Binding the result to a `let` first is equivalent and releases at scope exit instead.

The release is withheld where it cannot be proven safe -- when the callee may hand the argument back through its own return value, when the call crosses a foreign boundary whose contract governs the result, and for a `spawn`ed call, whose task may still be running. In those cases the value is kept rather than freed.

The experimental Adaptive Inference Framework may choose stack, region, reference-counted, or traced strategies based on analysis and annotations. These strategies are implementation mechanisms; they do not remove source-level ownership rules.

Prismio 0.3 should not yet be described as having a complete formally proven borrow checker or universal leak-freedom guarantee. Foreign code, raw pointers, experimental allocation tiers, and incomplete semantics remain boundaries where contracts matter.

## Loops and conditional moves

Moving an outer binding from within a loop is rejected because later iterations could observe it as moved. Prismio 0.3 has no reference type, borrow blocks, user-written lifetimes, or general flow-sensitive alias model.

<!-- prismio-check: fail -->
```prismio
import std.io

struct Work { id: Int }
fn consume(sink work: Work) -> Int { return work.id }

fn main() -> Int {
    let work = Work { id: 1 }
    for index in 0..<2 {
        consume(work)
        println(index)
    }
    return 0
}
```

Even though application logic might intend only one consuming path, the loop can execute more than once. Transfer ownership outside the loop or restructure the data so each iteration owns a distinct value.

Branch-sensitive move checking exists where supported by semantic analysis, but do not assume a fully general alias or path theorem. Prefer simple, visible ownership flows.

## Foreign ownership

`extern fn` declarations can attach contracts such as `borrow`, `retain`, `consume`, `out`, `alias`, and `produce(free_fn)`. Those contracts tell the compiler how ownership crosses an ABI boundary, but Prismio cannot verify the foreign implementation. A wrong declaration can cause leaks, use-after-free, or double destruction despite valid Prismio source.

## Rules summary

- Strings, lists, and structs are move-only; scalars, enums, raw pointer values, and arrays of a known length copy. A `[T]` parameter views the caller's array.
- Ordinary parameters borrow move-only values.
- `sink` transfers ownership to the callee.
- `inout` grants temporary mutable access while the caller retains ownership.
- Assignment into another owned location and list insertion can move a value.
- `drop` consumes a currently owned move-only value.
- A moved or dropped binding cannot be read.
- An outer move-only binding cannot be consumed inside a repeating loop when later iterations could reuse it.
- A `borrow` field reads what its lender owns, and a `borrow mut` field may change it.
- There is no general reference type or user-written lifetime syntax.

See the [memory model](/specification/memory-model) for specification language and the [ownership error index](/errors) for repair-oriented examples.
