---
title: Foreign function declarations
description: Prismio 0.4 extern fn, extern struct and extern let syntax, structs by value, C function pointers, ownership contracts, and globals defined in C.
status: stable
version: "0.4.0"
lastUpdated: "2026-12-22"
tags: [ffi, extern, c-abi, ownership-contracts, globals]
related: [guides/calling-c, guides/ffi, cookbook/c-ffi, specification/behavior]
---

`extern fn` declares a symbol supplied by the Prismio runtime or a linked C-compatible library. It has a typed signature and no Prismio body.

```prismio
extern fn strlen(text: String borrow) -> Usize
```

Calls use the ordinary function-call syntax after the declaration:

```prismio
let length: Usize = strlen(message)
```

The compiler emits a foreign symbol reference. The build/link step must provide a compatible definition; a declaration alone does not install a library or verify the symbol exists.

## ABI responsibility

Every declared parameter and return type must match the actual foreign function's calling convention, width, pointer representation, and ownership behavior. Prismio can type-check its side of the call, but it cannot inspect the linked implementation.

Use exact-width integer types for C interfaces where the header uses fixed widths. `Isize` and `Usize` follow the selected target's pointer width. `Char` is byte-sized. `String` is Prismio runtime-managed data, not automatically interchangeable with every C string convention.

Raw `Ptr` is available for opaque foreign addresses. A raw `Ptr` cannot be read through. To read or write the memory behind an address, use the typed [`Ptr<T>`](/language/pointers); Prismio has no general unsafe block, so keep that code behind small extern declarations.

## Structs

A struct C reads has to be laid out the way C lays it out. Write `repr(C)` before it, or `packed` for a C struct with no
padding. Without either, Prismio is free to reorder the fields, and the compiler refuses to pass the struct (`P4145`).

How the parameter is written says what C receives:

| Prismio | C |
|---|---|
| `a: Vec2` | `struct Vec2 a`, a copy |
| `borrow a: Vec2` | `const struct Vec2 *a` |
| `inout a: Vec2` | `struct Vec2 *a`, which the function may write to |
| `sink a: Vec2` | `struct Vec2 *a`, which the function now owns |
| `-> Vec2` | returns `struct Vec2` by value |

The C library's `div` returns a struct of two ints by value:

<!-- prismio-check: pass -->
```prismio
import std.io

repr(C) struct Division { quotient: Int, remainder: Int }

extern fn div(numerator: Int, denominator: Int) -> Division

fn main() {
    let d = div(17, 5)
    println(d.quotient)
    println(d.remainder)
}
```

```text
3
2
```

A struct passed by value may hold numbers, `Bool`, `Char`, `Ptr`, enums with no payload, `Array<T, N>` and other `repr(C)`
structs. A `String` or a `Vec` has no C type (`P4146`). A struct with `align(n)`, and any struct in a function that ends in
`...`, has to go by address for now (`P4147`).

Before 0.4 every struct crossed as an address. If the C function takes a pointer, add `borrow` or `inout`.

## Types only C knows

Many C libraries hand out a pointer to a struct and never say what is in it: `FILE`, `sqlite3`. Declare one with
`extern struct` and no body, and use it behind a pointer:

<!-- prismio-check: pass -->
```prismio
import std.io

extern struct FILE

extern fn tmpfile() -> Ptr<mut FILE>?
extern fn fclose(file: Ptr<mut FILE>) -> Int

fn main() {
    if let file = tmpfile() {
        println(fclose(file))
    }
}
```

A `Ptr<sqlite3>` is then a different type from a `Ptr<FILE>`, so passing one for the other is a compile error. There is no
value of such a type, and nothing to read through the pointer (`P4151`).

## Function pointers

`extern fn(A) -> R` is the type of a C function pointer. Give it the name of a function, or a closure:

<!-- prismio-check: pass -->
```prismio
import std.io

repr(C) struct Row { a: Int, b: Int, c: Int }

extern fn qsort(base: Ptr<mut Int>, count: Usize, size: Usize,
                compare: extern fn(Ptr<Int>, Ptr<Int>) -> Int)

fn ascending(a: Ptr<Int>, b: Ptr<Int>) -> Int {
    return a.load() - b.load()
}

fn main() {
    let row = Row { a: 9, b: 3, c: 7 }
    qsort(&mut row.a, 3, 4, ascending)
    println(row.a)
    qsort(&mut row.a, 3, 4, |a, b| b.load() - a.load())
    println(row.a)
}
```

```text
3
9
```

The type can also be a field of a `repr(C)` struct, for a table of operations, and a result. Calling the value calls the C
function: `ops.open(3)`. One that may be null is `(extern fn(Int) -> Int)?`, and has to be unwrapped before it is called.

A C function pointer is only an address, so a closure that captures a variable cannot become one (`P4152`). C libraries
take a `void *` beside the callback for this; pass your state through it. The signature takes numbers, `Bool`, `Char`,
enums and pointers (`P4150`). For C text, take a `Ptr` and read it with `stringFromCString`.

`fn(A) -> R`, without `extern`, is a Prismio function value. It can capture, and C cannot call it, so an `extern fn` that names one is refused (`P4149`).

## Parameter ownership contracts

Foreign parameter contracts follow the parameter type:

- `borrow` — foreign code does not retain or consume the value.
- `bytes` — `borrow`, and the callee reads no terminator. `String` parameters only.
- `retain` — foreign code keeps a reference.
- `retain_in(k)` — ownership is retained through parameter position `k`.
- `consume` — foreign code takes ownership.
- `out` — the argument is an output location.

A borrow contract is appropriate for a function such as a read-only length calculation. `consume` is appropriate only when the foreign function becomes responsible for releasing the passed resource. `retain` and `retain_in(k)` describe longer-lived aliases that must be represented correctly in AIF and ownership analysis.

The exact postfix placement is part of the extern signature:

```prismio
extern fn inspect(data: String borrow) -> Int
extern fn accept(data: String consume) -> Int
extern fn remember(data: String retain) -> Int
```

Do not add a foreign contract by guesswork. Read the C header and implementation documentation, then test creation, success, error, and cleanup paths.

### `bytes`, for a C function that takes a pointer and a length

`bytes` is the one contract that describes **marshalling rather than ownership**. Its ownership meaning is `borrow` exactly; what it changes is the value the callee receives.

A `String` produced by slicing is a *view*: a pointer and a length into a buffer that continues past it, with no terminator of its own. Under every other contract the boundary therefore hands foreign code a NUL-terminated **copy** of a view, and releases that copy when the call returns. That copy is what makes `strlen`-style C functions safe to call with a slice.

`bytes` says the callee was given the count separately and never looks for a terminator, so the String's own pointer crosses and no copy is made:

```prismio
extern fn write(fd: Int, buffer: String bytes, count: I64) -> I64
extern fn hash_bytes(data: String bytes, len: I64) -> U64
```

Declare it only when the C signature takes an explicit length. If foreign code reads to a NUL and you declare `bytes`, it will read past the end of a view — the copy that prevented that is exactly what you turned off.

It applies to `String` parameters and nothing else; there is no copy to suppress for any other type, and the compiler rejects it elsewhere.

The saving is not incidental. A loop that advances through a buffer — retrying a short `write`, hashing in chunks — takes a view of what remains on every pass, and under `borrow` each pass copies the whole remainder. `std.io`'s console write gets the same treatment for exactly that reason (`std/io/output.psm`, where it is a builtin rather than an `extern fn`).

### C text as a pointer

A `Ptr<Char>` or `Ptr<Char>?` parameter is C's `const char *`. A string literal goes straight in. A String made at run time is
written `borrow name`, which says the function only reads it during the call; without it the call is refused (`P4153`), since C may
keep a pointer to text that is freed after its last use.

<!-- prismio-check: pass -->
```prismio
import std.io

extern fn strlen(text: Ptr<Char>?) -> Usize

fn main() {
    let name = "Ada".concat(" Lovelace")
    println(strlen("four"), strlen(borrow name))
}
```

## Return ownership contracts

Return contracts are `alias` for a borrowed/aliased result and `produce(free_fn)` for newly owned memory with a named release function.

An `alias` result refers to storage owned elsewhere. The application must not treat it as independently owned or outlive the documented source owner. `produce(free_fn)` says the call creates owned storage and names the function required to release it.

The name is the deallocator Prismio calls. For a `String` result, the bytes are copied into a string of Prismio's own as the call returns, and `free_fn` is called on the original right there. Your library gets its block back before the next statement runs, and nothing Prismio releases later came from it:

<!-- prismio-check: pass -->
```prismio
import std.io

// libc's strdup allocates with malloc, so its deallocator is libc's free.
extern fn strdup(text: String borrow) -> String produce(free)

fn main() -> Int {
    let copy = strdup("a string from the C heap")
    println(copy)
    return 0
}
```

A library with its own allocator names its own function, `produce(lib_string_free)`, and the same happens with that. On a `Ptr` or an integer handle, Prismio releases nothing, so the name documents what your code must call. On a type Prismio releases itself, such as a struct, the release would not be `free_fn`, so the compiler refuses the declaration (P4112):

<!-- prismio-check: fail -->
```prismio
struct Point { x: Int, y: Int }

extern fn point_new(x: Int, y: Int) -> Point produce(point_free)

fn main() {
    let p = point_new(1, 2)
}
```

Return a `Ptr` and call the deallocator yourself, or write a C adapter that copies into a struct. `produce(rt_free)` is the runtime's own spelling, for a C function that allocates with `rt_base_alloc`. The standard library's declarations use it.

These contracts connect foreign behavior to compiler allocation/ownership analysis. They do not cause Prismio to verify that `free_fn` is correct, thread-safe, or compatible with the allocator that created the storage.

## Foreign globals

`extern let` names a global variable that C code defines: a counter a library exposes, a flag it reads, a setting it expects you to change. It is `extern fn` for storage instead of code.

<!-- prismio-check: pass -->
```prismio
import std.io

extern let optind: Int
extern let mut opterr: Int

fn main() -> Int {
    opterr = 0
    println(optind)
    return 0
}
```

Every read loads the value from the foreign storage, so a change the C side makes is visible at the next read. An assignment stores into that storage, and is allowed only when the declaration says `extern let mut` — the same rule as an ordinary `let`.

The declaration needs a type and cannot have an initializer, because the foreign object file defines the global and gives it its value:

<!-- prismio-check: fail -->
```prismio
extern let optind: Int = 1

fn main() -> Int {
    return optind
}
```

```text
error[P3004]: extern global `optind` cannot have an initializer
  note: foreign code defines it and gives it its value; drop `extern` to define it in Prismio instead
```

### Which types a foreign global may have

An extern global holds a value that nobody owns: an integer type, `Float`, `Char` or `Ptr`. Match the width to the C declaration. A C `int` is `Int`, a `long` on a 64-bit Unix target is `I64`, a `size_t` is `Usize`, and any pointer is `Ptr`.

- **`String`, structs, lists and optionals are rejected.** A C `char*` global is not a Prismio `String`, and a struct would be released at the end of a scope by a program that never allocated it. Reach that data through an `extern fn` whose return contract says who owns it.
- **`Bool` is rejected.** A C `bool` is a byte, and Prismio's `Bool` is one bit wide. Declare the global `U8` and compare it with `0`.

<!-- prismio-check: fail -->
```prismio
extern let program_name: String

fn main() -> Int {
    return 0
}
```

```text
error[P4111]: extern global `program_name` cannot have type String
```

### Visibility

`extern let` takes the same markers as `extern fn`, with the same default: an unmarked declaration is private to the file that declares it. Mark it `public` to make it part of the module's surface, or `internal` to share it within a package.

```prismio
// getopt/vars.psm
public extern let mut opterr: Int
extern let optind: Int
```

A file that imports `getopt.vars` can read and assign `opterr`. Reading `optind` there reports that it is [private to the file that declares it](/errors/visibility-violation).

Keeping a foreign global private and exposing a function instead is usually the better shape. `std.process` works this way: the runtime's argument vector is two private `extern let` declarations, and `process.args` is the only way to reach them.

### Linking a foreign global

A declaration does not create the storage. An object file or library in the link, named by the target's `native` or `link` block, has to define a global with exactly that symbol name and a matching type, or the link fails. `prismio run --jit` resolves the symbol from the running process instead.

A `workload` runs at build time in a sandbox, so it sees each foreign global as a private zero, just as a foreign function there is a stub that returns zero. The shipped program still refers to the real symbol.

## A minimal integration workflow

1. Identify the exported C-compatible symbol and its header signature.
2. Map widths and pointer-shaped values explicitly into Prismio types.
3. State parameter and return ownership contracts.
4. Name the C source or the library in the project's `build.ums`, with a `native` or `link` block, and build with `prismio build`.
5. Test success, failure, zero-length, and cleanup behavior on every supported target.
6. Keep the extern declarations in one small source boundary so an ABI change is easy to audit.

See [Calling C from Prismio](/guides/calling-c) for a complete project, the [FFI guide](/guides/ffi) for ownership contracts, and the [C FFI cookbook](/cookbook/c-ffi) for a focused example.

Contract spelling is optional on legacy/runtime declarations, but ownership-sensitive external APIs should state it. The declaration must match the actual symbol and ABI. Prismio cannot inspect foreign code to validate that promise.

## Safety boundary

An incorrect foreign declaration can cause memory corruption, leaks, double destruction, stale aliases, or platform-specific failures even when the Prismio program passes semantic analysis. FFI correctness is therefore a joint contract between source, compiler target, linker, and foreign implementation.

Keep foreign calls narrow, validate values before crossing the boundary, translate foreign error codes into explicit Prismio states, and avoid exposing raw pointers throughout application code.

### Not available yet

- C++ headers. A C header is read for you: see [calling C](/guides/calling-c#let-prismio-read-the-header).
- C unions and bit-fields.
- A struct by value in an `export fn`: it crosses as an address.
- A static or shared library built from Prismio for C to link, and a header for it.
- C++ names: reach a C++ function through an `extern "C"` wrapper.

## Variadic and overloaded externs

A C function that ends in `...` is declared with a bare `...` after its named parameters. Each extra argument at a call is a number, a character, a `Bool`, a pointer or a `String`; the compiler declares the function variadic, so every target passes the extras the way a C compiler would (on Apple's arm64 they go on the stack), and applies C's default promotions: a `Bool`, a `Char` and an 8- or 16-bit integer travel as an `int`, signed or unsigned by their own type. A `String` is handed over as a C string for the length of the call: a literal as it is, and one made at run time as `borrow name`, because C may keep the pointer (`P4153`, as for [C text](#c-text-as-a-pointer)).

<!-- prismio-check: pass -->
```prismio
import std.io
import std.mem
import std.sys

extern fn snprintf(buffer: Ptr, size: Usize, format: String borrow, ...) -> Int

fn main() -> Int {
    let block = alloc(64)
    let buffer = pointerAt(block)
    snprintf(buffer, 64, "%d-%s-%.1f", 7, "text", 2.5)
    println(stringFromCString(buffer))
    let name = "Ada".concat("!")
    snprintf(buffer, 64, "%s", borrow name)
    println(stringFromCString(buffer))
    free(block)
    return 0
}
```

A pack (`...args: Int`) is not a C vararg and is refused on an `extern fn`.

One C symbol can be declared more than once at different parameter types, and a call picks by its arguments. A kernel header's `foo(int)` and `foo(const char *)` are both ways into the same function:

```prismio
extern fn strlen(text: String borrow) -> Usize
extern fn strlen(block: Ptr) -> Usize
```

Two declarations whose parameters are written alike are one declaration, so two modules may each declare the externs they use. For the address of a function (an operations table, a callback) and a pointer to a string literal, see `functionAddress("name")` and `cString("literal")` in `std.sys`.

