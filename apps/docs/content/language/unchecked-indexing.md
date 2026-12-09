---
title: Unchecked indexing
description: How to leave the bounds check off an array or slice index with @unchecked and unsafe { }, what stays checked, what happens when an index is wrong, and when it is worth doing.
status: experimental
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [unchecked, unsafe, indexing, bounds-check, arrays, slices]
related: [language/arrays-and-lists, language/tags, language/pointers, language/low-level]
---

Every index into an `Array<T, N>` or a `[T]` view is compared with the length, and an index that is out of range stops the program. The compare costs a few instructions on each access. In a hot loop where you know the index is in range, and the compiler cannot see why, that cost can show up in a measurement. `@unchecked` and `unsafe { }` leave the compare out where you ask for it, and they say so in the code.

Both are new in 0.3, and experimental: the spelling may change before 1.0.

## See the check, then turn it off

This function scans a sorted array for the first value at least as large as `target`. It stops when it finds one, so it relies on the array holding such a value.

<!-- prismio-check: pass -->
```prismio
import std.io

fn firstAtLeast(sorted: [Int], target: Int) -> Int {
    let mut i = 0
    while (sorted[i] < target) { i = i + 1 }
    return i
}

fn main() {
    let data: Array<Int, 4> = [1, 3, 5, 7]
    println("${firstAtLeast(data, 5)}")
    println("${firstAtLeast(data, 9)}")
}
```

No value in `data` is 9 or more, so the second call walks off the end, and the check catches it:

```text
$ prismio run checked.psm
Built checked
2
runtime error: index 4 is out of range for an array of length 4
```

If the caller guarantees a sentinel, a last element at least as large as any target, the loop cannot leave the array. Tagging the function with `@unchecked` removes the compare from `sorted[i]`. The `unsafe` block does the same for the statements inside it:

<!-- prismio-check: pass -->
```prismio
import std.io

// The last element is a sentinel, at least as large as any target the callers pass.
@unchecked
fn firstAtLeast(sorted: [Int], target: Int) -> Int {
    let mut i = 0
    while (sorted[i] < target) { i = i + 1 }
    return i
}

fn sum(values: [Int]) -> Int {
    let mut total = 0
    unsafe {
        for i in 0..<values.length { total = total + values[i] }
    }
    return total
}

fn main() {
    let data: Array<Int, 5> = [1, 3, 5, 7, 1000000]
    println("${firstAtLeast(data, 5)}")
    println("${sum(data)}")
}
```

```text
$ prismio run unchecked.psm
Built unchecked
2
1000016
```

## Where it applies

| Written | Scope |
|---|---|
| `@unchecked` above a function | every array and `[T]` index in its body |
| `@unchecked` in front of a loop | the loop, its condition included |
| `unsafe { ... }` | the statements in the block |

It needs no import. The scope is the marker, so a reader can find every unchecked index by searching for the word. Everywhere outside the scope the check stays.

## What stays checked

Only the compare of an array or `[T]` index is left out. These are checked as before:

- `Vec` indexing.
- Arithmetic, including overflow where `--overflow-checks` asks for it, and division by zero.
- Ownership and borrowing.
- Every index in a function the scope calls. A call out of the scope checks its own indexes.

Typed pointers are a separate subject: see [pointers](/language/pointers).

## What goes wrong when the index is wrong

An index out of range inside the scope is undefined, as it is in C. It can read or write the memory next to the array, and nothing stops the program or prints a message. A bug of this kind may show up much later, somewhere unrelated. Keep the scope as small as the reason you can state for the index being in range.

## When it is worth it

Use it when a measurement says the compare costs something, and the reason the index is in range is one the compiler cannot see, such as a sentinel in the data. The compiler already drops the compare where it can prove the index in range: a counting loop over `0..<n`, or a binary search under `while (lo < hi)`, pays little or nothing for it. Tag those and you gain nothing.

In the freestanding benchmark suite, `quicksort` with `@unchecked` on its partition runs 9.39 million instructions on the bare-metal image, against 11.08 million checked and 10.10 million for the C version, which indexes without a check. That is one workload on one machine. Measure your own loop before tagging it.

## Where to go next

- [Arrays, vectors and slices](/language/arrays-and-lists) describes the checked indexes this page turns off.
- [Tags](/language/tags) lists the other built-in tags.
- [Low-level programming](/language/low-level) covers the raw pointer and register access that `unsafe { }` does not unlock.
