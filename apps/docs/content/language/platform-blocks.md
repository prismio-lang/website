---
title: Platform blocks
description: linux { }, macos { } and windows { } — code that exists only when the target operating system is the one named.
status: experimental
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [language, platform, conditional, syscall]
related: [stdlib/platform, stdlib/syscall, guides/freestanding, language/low-level]
---

A platform block is code for one operating system:

```prismio
import std.sys

fn main() -> Int {
    linux {
        let pid = linux.syscall.getpid()
    }
    macos {
        let pid = macos.syscall.getpid()
    }
    windows {
        // Win32 through `extern fn`
    }
    return 0
}
```

The target is decided while the file is read, from the same target triple [`platform.current`](/stdlib/platform) answers. A block for another system is **parsed and dropped**: a syntax error in it is an error everywhere, but nothing in it is type-checked, so it may name functions that only exist on its own system.

## In a function, and around declarations

Inside a function a block is an ordinary scope, as if it were `if (true) { ... }` for the matching system and absent for the others: a `let` inside it ends with it.

At the top of a file a block puts its declarations in the module, and the braces are not a scope:

```prismio
import std.io

linux {
    fn separator() -> String { return "/" }
}
windows {
    fn separator() -> String { return "\\" }
}
```

Blocks nest. `linux { macos { ... } }` is never true, so what is inside is never compiled anywhere.

## Architecture blocks

`arm64 { }` and `x86_64 { }` work the same way for the processor being compiled for. They are what [inline assembly](/stdlib/asm) needs, since its instructions do not exist on the other one. Nest them inside an operating system block when both matter. They are not in a released compiler yet.

```prismio
fn first() -> Int {
    arm64 { return 1 }
    x86_64 { return 2 }
    return 0
}
```

## Contextual words

`linux`, `macos`, `windows`, `arm64` and `x86_64` are not reserved. A word begins a block only at the start of a statement or declaration and only when `{` follows, so a variable called `linux` keeps compiling.

## What a block is not

It decides by operating system or architecture only. For anything else, or when every branch should still be checked, use [`platform.architecture`](/stdlib/platform), a compile-time constant that costs nothing. A platform block removes code before it is checked; `if (platform.isLinux)` does not.
