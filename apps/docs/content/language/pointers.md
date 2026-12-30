---
title: Pointers
description: "Ptr<T>, the typed pointer: never null, written only through Ptr<mut T>, made with &, with volatile and atomic access."
status: experimental
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [pointers, ptr, volatile, atomics, low-level, ffi, std.sys]
related: [language/low-level, language/ffi, language/types, language/structs, language/generics, stdlib/raw, stdlib/mem, guides/freestanding]
---

> **⚠️ Manual memory is being reworked.** Pointers and raw memory have known safety holes and inconsistencies. We are working on them, and they will be **fixed and stable by the v0.4.0 release**. See [known gaps and inconsistencies](#known-gaps-and-inconsistencies).

Most Prismio programs never hold a pointer: a `Vec`, a `String` or a struct is a value the language manages. A pointer is for the places where you are handed an address, or have to make one: a device register, a header inside a buffer, a block a C function returned, a lock word shared between threads.

It is **experimental**: the spellings may change before 1.0. A typed pointer removes null, accidental writes and accidental stepping. It does not remove a dangling address or an index past the end of a block; those are as undefined as they are in C.

> **New in 0.4.** A pointer is no longer read without `*`, printing one shows its address, and `let p = &v` works on a value that owns memory. In 0.3, `p + 1` read the value and the other two were errors.

## Two kinds of pointer

| Type | Meaning |
|---|---|
| `Ptr` | An opaque handle for foreign code. No pointee, no arithmetic, no reads. |
| `Ptr<T>` | A pointer to a `T` that is **never null**, one machine word wide, that Prismio code can read through. |

An absent typed pointer is `Ptr<T>?`, which costs nothing extra. It narrows like any [optional](/language/optionals): after `if p != none`, or past an `if p == none` that returns, `p` is a `Ptr<T>`. Otherwise unwrap it with `expect(p)` or `p ?? fallback`.

What a pointer may do is written in front of what it points at:

| Type | Meaning |
|---|---|
| `Ptr<T>` | Read only. |
| `Ptr<mut T>` | May write: `p.field = v`, and `p.store(v)` for a scalar. |
| `Ptr<volatile T>` | Every access is volatile: a read, a write, a field, an operand. |
| `Ptr<mut volatile T>` | Both, in either order. |

`T` is plain data: a number, `Bool`, `Char`, an enum, another pointer, an inline `Array<U8, N>`, or a struct made of those. `Ptr<String>` and a pointer to a struct that holds a `Vec` are refused, because a pointer moves bytes in and out of memory that nothing releases. A struct may hold a pointer to itself: `next: Ptr<Node>?`.

## Reading and writing

A pointer is a pointer **everywhere**, and `*p` is what it points at. `p.load()` reads it too. A field of a struct is the one thing read without a `*`: `p.magic`, with no `p->field`.

| Code | Meaning |
|---|---|
| `p` | The pointer. `println(p)` and `"${p}"` show its address, as `0x16fdff2c8`. |
| `*p` | The value it points at. |
| `p + 1`, `-p`, `let n: Int = p`, `p` for an `Int` parameter | Errors: write `*p`. |

<!-- prismio-check: pass -->
```prismio
repr(C) struct Header {
    magic: U32,
    length: U32,
    flags: U16,
}

fn verify(p: Ptr<Header>) -> Bool {
    if p.magic != 0x5052534D { return false }
    return p.length > 0
}

fn next(counter: Ptr<Int>) -> Int {
    let copy = counter          // still a pointer
    return *copy + 1            // the value, plus one
}

fn third(items: Ptr<Int>, end: Ptr<Int>) -> Int {
    // Three elements on, if that stays inside `end`: `none` otherwise, never a stray pointer.
    let found = items.advance(2, end)
    if found == none { return -1 }
    return expect(found).load()
}

fn reset(p: Ptr<mut Header>, counter: Ptr<mut Int>) {
    p.magic = 0x5052534D        // a store at the field's own width
    p.length += 1               // read and write the field, at its own width
    counter.store(0)            // a scalar is written with `store`
}

fn main() -> Int {
    return 0
}
```

`p.magic` is one load at the field's own alignment. A pointer cannot be stepped by accident: `p + 1` is refused, and the next address is `p.offset(1)`. A field that is itself a struct is a pointer to it, so `packet.header.magic` reads through two.

Two pointers under one operator are an error, because `p == q` could mean where they point or what they hold: use `p.sameAs(q)` for the first and `p.load() == q.load()` for the second.

Only a `Ptr<mut T>` writes. `ro.value = 1` through a read-only `Ptr<T>` is an error that names the `Ptr<mut T>` to take, `p = 5` is an error that points at `p.store(5)` (it would replace the pointer, not the value), and a field that is itself a struct is written a field at a time, not assigned whole.

## What the compiler assumes

What the compiler tells the optimiser about a `Ptr<T>` parameter is only what is always true of it:

- it is **not null**;
- it is **aligned** for a `T`;
- unless it is `mut`, the function **does not write** through it, which lets it keep values in registers and move loads earlier.

It does **not** assume the pointer may be read early. A pointer may point one past the end of its block (`p.offset(count)`, or the `limit` you give `advance`), and passing one is fine. And it does not assume that two pointers of different types are apart: `cast` can make a `Ptr<Float>` and a `Ptr<U64>` the same bytes, so a write through one is always seen by a read through the other.

A `Ptr<mut T>` becomes a `Ptr<T>`, and becomes the opaque `Ptr` that foreign code takes. A read-only `Ptr<T>` does not become `Ptr`, because foreign code may write through an opaque one; and a volatile pointer never does, so a C function that writes a register is declared with a `Ptr<mut volatile T>` parameter.

## Where a pointer comes from

From one of your own variables, with [`&`](#the-address-of-a-variable). From foreign code, as a return type or a parameter:

```prismio
extern fn calloc(count: Usize, size: Usize) -> Ptr<mut Header>
```

From a [`Buffer`](/stdlib/mem) (`buffer.pointer`) or a block from `alloc`, which hand out typed pointers into memory they own.

Or from an address, with the functions below. A file that has not written `import std.sys` cannot call them. That import is meant to be the `unsafe` marker, though it [does not yet cover everything](#known-gaps-and-inconsistencies):

| Function | Meaning |
|---|---|
| `Ptr<T>.at(address)` | A `Ptr<T>?`: `none` for 0 or an address a `T` cannot sit at. |
| `Ptr<T>.atUnchecked(address)` | A `Ptr<T>`, trusting the address. |
| `Ptr<U>.cast(p)` | The same address as another type. Refused when `U` needs stricter alignment than the pointee promises (a `Ptr<U8>` is not a `Ptr<U64>`), when it would add `mut` to a read-only pointer, or when it would drop `volatile`. |
| `Ptr<U>.castAligned(p)` | A `Ptr<U>?`, `none` when `p`'s address cannot hold a `U`. The way from bytes to a wider type. |
| `Ptr<U>.castUnchecked(p)` | A `Ptr<U>`, on your word that the address is aligned for a `U`. |

<!-- prismio-check: pass -->
```prismio
import std.sys

fn word(p: Ptr<U8>) -> U32? {
    // A byte pointer is only a `Ptr<U32>` if its address says so.
    let wide = Ptr<U32>.castAligned(p)
    if wide == none { return none }
    return expect(wide).load()
}

fn main() -> Int {
    return 0
}
```

## The address of a variable

`&x` is a `Ptr<T>` to a place the program already has, and `&mut x` a `Ptr<mut T>`: a local, a global, a field, or an element of an array or a `Vec`. `*p` reads through it, and `*p = v` and `*p += v` write through it, the same as `p.load()` and `p.store(v)`.

<!-- prismio-check: pass -->
```prismio
fn bump(counter: Ptr<mut Int>) {
    *counter += 1
}

fn main() -> Int {
    let mut hits = 0
    bump(&mut hits)
    let mut values: Vec<Int> = [1, 2, 3]
    bump(&mut values[1])
    if hits != 1 or values[1] != 3 { return 1 }
    return 0
}
```

- A `&mut` place holds plain data, as for any typed pointer. A `String`, a `Vec` or a struct holding one is pointed at [read-only](#pointing-at-a-value-that-owns-memory).
- `&mut` needs a place the program may change: a `let mut` variable, or a field or element of one.
- `&v[i]` is checked when it is made: `i` is in range, and the `Vec` stores its elements inline at the pointer's width. What the `Vec` does afterwards is not checked, and a `push` may move its elements.
- `p[i]` is the element `i` steps from `p`, read or written. It steps where the compiler cannot vouch for it, so it needs `import std.sys`, like `p.offset(i)`.
- A `*` or `&` that starts a line and touches what follows is a prefix, so `*p = 1` on its own line is a new statement. A product continued onto a new line keeps its space (`* 2`).

The compiler refuses a pointer that plainly outlives its variable: one that is returned, stored somewhere longer-lived, sent on a channel, handed to a spawned task, captured by a closure, or assigned to a name declared outside the variable's block. A struct cannot be replaced as a whole while a pointer made from it may be in use. It is not a borrow checker: a pointer passed to a function that keeps it is not followed, and is yours to get right.

A function that takes an address is compiled without the loop optimizations that assume a variable changes only where it is assigned.

## Pointing at a value that owns memory

`let p = &v` also works where `v` is a `String`, a `Vec`, or a struct or enum holding one. `*p` and `p.field` then read `v` itself: nothing is copied, a later change to `v` is seen, and `p.addr` and `println(p)` give its address.

<!-- prismio-check: pass -->
```prismio
import std.io
import std.string

fn main() {
    let mut name = "Prismio"
    let p = &name
    name = name.concat("!")
    println(*p)                 // Prismio!
    println(p.length)           // 8
}
```

This pointer only reads, and only where it was made:

- It is written `let p = &v`, without `mut`, and `v` is a variable's name. There is no `&mut` of such a value, and no `&v.field` or `&v[i]` of one.
- It cannot be passed to a function, stored, returned or captured. Pass `v` itself.
- Nothing can be changed through it, including by a method such as `push`.
- A struct `v` cannot be replaced as a whole while `p` exists; assign its fields one at a time. A `String` or a `Vec` can be replaced, and `p` reads the new value.
- `*p` cannot move `v` out. Write `(*p).clone()`, or move `v` itself.
- Moving `v` ends the pointer: reading `*p` afterwards is a use of a moved value.

## Moving a pointer

A pointer's address and its motion are methods, never operators, so `p + 1` cannot be mistaken for stepping. The ones that cannot leave the block you hand them need no import:

| Method | Meaning |
|---|---|
| `p.addr` | Where it points, as a `Usize`. A property. |
| `p.advance(n, limit)` | `n` elements on, or `none` rather than pass `limit` going that way. One past `limit` is allowed. |
| `p.offsetFrom(q)` | Elements from `q` to `p`, as an `Int`. Defined only between pointers into one array, as C's subtraction is. |
| `p.isAligned(a)` | Whether the address is a multiple of `a`, a power of two. |
| `p.sameAs(q)` | Whether both point at the same place. |

The ones that step somewhere the compiler cannot vouch for need `import std.sys`, like the constructors above:

| Method | Meaning |
|---|---|
| `p.offset(n)` | `n` elements on (`inbounds`). A 12-byte struct steps 12 bytes. |
| `p.byteOffset(n)` | `n` bytes on. The result may not be aligned for what it points at. |
| `p.wrappingOffset(n)` | `n` elements on without the `inbounds` promise, for a ring buffer. |

Without the import, `p.offset(1)` is an error whose note names `advance(n, limit)`.

<!-- prismio-check: pass -->
```prismio
import std.sys

fn sum(items: Ptr<Int>, count: Int) -> Int {
    let mut total = 0
    let mut cursor = items
    for i in 0..<count {
        total += cursor.load()
        cursor = cursor.offset(1)
    }
    return total
}

fn main() -> Int {
    return 0
}
```

## Volatile and atomic access

A **volatile pointer** is how a device is written. Every access through a `Ptr<volatile T>` is volatile, including a field read, a field write and a struct inside it, so a driver cannot write one register access the optimiser may drop or hoist out of a loop:

<!-- prismio-check: pass -->
```prismio
import std.sys

repr(C) struct Uart {
    data: U32,
    status: U32,
}

fn send(uart: Ptr<mut volatile Uart>, byte: U8) {
    uart.status = 0x20                  // a volatile store
    if (uart.status & 0x20) == 0 { return }   // a volatile load, read again every time
    uart.data = byte as U32
}

fn counter(c: Ptr<mut Int>) -> Int {
    c.writeVolatile(1)                  // the one-off form, on a pointer that is not volatile
    return c.atomicAdd(1, AtomicOrder.AcqRel)   // the old value; see std.sys for the orderings
}

fn main() -> Int {
    return 0
}
```

`p.readVolatile()` and `p.writeVolatile(v)` are the one-off forms. `p.atomicLoad(order)`, `atomicStore`, `atomicSwap`, `atomicAdd`, `atomicSub`, `atomicAnd`, `atomicOr`, `atomicXor` and `atomicCompareExchange` are the atomic ones, with the ordering written at the call as a variant of `AtomicOrder` ([`std.sys`](/stdlib/raw)).

A volatile pointer stays volatile: it does not become the opaque `Ptr`, and `cast` takes it only to another volatile pointer.

## In generics

A function generic over the pointee takes `Ptr<T>` and solves `T` from the argument, and a `Ptr<mut T>` is accepted where a read-only `Ptr<T>` is wanted:

<!-- prismio-check: pass -->
```prismio
fn first<T>(p: Ptr<T>) -> T {
    return p.load()
}

fn main() -> Int {
    return 0
}
```

[`std.mem`](/stdlib/mem) uses this for its typed blocks: `alloc` reads the element size off the type.

## Known gaps and inconsistencies

> **⚠️ We are working on these.** Everything in this section will be **fixed and stable by the v0.4.0 release**. Spellings and rules on this page may change as it is.

Do not rely on any of these behaviours.

### Safety holes

| What you can write | What happens |
|---|---|
| `p.addr.storeU32(v)` on a read-only `Ptr<Int>`, with only `import std.mem` | The write goes through, even to a `let` variable. The optimiser has been told the function does not write through `p`, so the result is not dependable. |
| `a.loadU32()` or `a.storeU32(v)` at any number, with only `import std.mem` | Accepted without `import std.sys`. A bad address crashes or corrupts memory. |
| `return id(&x)`, where `id` hands its pointer back | Compiles. The pointer dangles. |
| `return (&x, 2)`, `return holder.pointer`, `out.insert(0, &x)` | Compile, although `return &x` and `out.push(&x)` are refused. The pointer dangles. |
| `let p = &s.a`, then `s = ...` | Compiles, and `p` still reads the old value. Only a pointer to `s` itself blocks the replacement. |
| `&mut v[0]`, then `v.push(...)` | A push may move the elements, and a later write through the pointer is lost or corrupts memory. |
| `both(&mut x.a, x)`, where the second parameter is `inout` | The same data is passed twice with no diagnostic. |

A [`--verify`](/guides/memory-and-aif) build catches a double `free` and a use after free through a typed pointer, though its summary line can still say `0 violation(s)` after reporting a double free. It does not check access at a raw address.

### Inconsistencies

**Writing and building**

- `*p += 1` and `*h.p = 2` work, but `*h.p += 1` is refused, with a message about calls.
- `*p` on a pointer to a struct is refused, so there is no `(*p).x`.

**`inout` and `&mut`**

- `inout` does not take a scalar such as `Int`, so changing a caller's number needs a `Ptr<mut Int>`.
- An `inout` argument has no marker at the call, and writing `&mut` there is an error.

**Parallel APIs**

- An address can be a `Ptr`, a `Ptr<T>` or a `Usize`.
- `alloc` answers a `Usize` and `allocOf` a `Block<T>`.
- Atomics exist by `Usize` (width in the name, always sequentially consistent) and by `Ptr<T>` (ordering written at the call).

## Not available

**A `Slice` view of a pointer.** A `Slice<T>` is a handle to a Prismio list header with an offset and a length, and every element access goes through that list, so a bare pointer and a count have nothing to be a view of. It needs a second view representation over foreign memory and the borrow rules for one, which is a design of its own. Until then, a pointer you step by hand (`advance` with a limit) is the bounded loop, and a `Buffer` is the checked container.

**`p->field`.** A field is read through a pointer with `p.field`. A pointer never converts from an `Int`; addresses come from `&`, foreign code, an allocator, or `std.sys`.

**Checks for a dangling pointer or an index past the end.** A typed pointer is unchecked for use after free and for bounds.

## Diagnostics

| Code | Message |
|---|---|
| `P4001` | ``cannot write through `Ptr<H>`, which is read-only`` (take a `Ptr<mut H>`) |
| `P4001` | ``cannot assign Int to `Ptr<mut Int>`: that would replace the pointer`` (write it with `p.store(value)`) |
| `P4001` | ``a pointer cannot point at String, which owns memory`` |
| `P4001` | ``` `+` needs a value, and this is a `Ptr<Int>` ``` (write `*p`) |
| `P4001` | ``` `p` points at `name`, which owns memory, so it cannot be passed on or kept ``` |
| `P4001` | ``cannot change a value through a `&` pointer to it, which only reads`` |
| `P4001` | ``cannot move `name` out through a pointer to it`` |
| `P4001` | ``` `&` takes the address of a variable, a field or an element ``` |
| `P4001` | ``this keeps a pointer to a local variable past the end of the variable: this function returns it`` |
| `P4001` | ``cannot replace `x` while a pointer made from it may be in use`` (assign its fields one at a time) |
| `P4001` | ```` `*` reads through a typed pointer, found Int ```` |
| `P4001` | ``both operands of `==` are pointers`` (`p.sameAs(q)` compares where they point, `p.load()` what they point at) |
| `P4001` | ``` `offset` steps a pointer somewhere the compiler cannot vouch for, which is `std.sys`'s: add `import std.sys` ``` |
| `P4001` | ``cannot cast `Ptr<mut U8>` to `Ptr<mut U64>`: `U64` needs 8-byte alignment, and `U8` promises 1`` (use `castAligned` or `castUnchecked`) |
| `P4001` | ``cannot cast `Ptr<mut volatile U32>` to `Ptr<mut U32>`: it is volatile`` |
| `P4001` | ``no overload of `takes` accepts these argument types`` (a read-only `Ptr<T>` passed where the opaque `Ptr` is wanted) |
