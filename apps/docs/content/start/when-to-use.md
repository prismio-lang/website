---
title: When to use Prismio, and when not to
description: An honest comparison of Prismio with Rust, Go, Zig, C++ and Python extensions, covering memory, safety, speed, tooling and maturity.
status: stable
version: "0.4.0"
lastUpdated: "2026-12-22"
tags: [comparison, rust, go, zig, cpp, python, overview]
related: [start/overview, guides/python, guides/memory-and-aif, faq]
---

Use Prismio today for speeding up a slow part of a Python program, for command-line tools and experiments, and for learning how a compiler manages memory. Do not use it yet for software that must not fail, or where you need a large library ecosystem. It is pre-1.0 and its syntax can still change.

## Compared at a glance

| | Prismio | Rust | Go | Zig | C++ |
|---|---|---|---|---|---|
| Memory is freed by | the compiler, which picks a method for each value | the compiler, from ownership | a tracing garbage collector | you | you, or destructors |
| Lifetime annotations | none | sometimes | none | none | none |
| Memory-safe | no: [some gaps are known](https://github.com/prismio-lang/prismio/blob/main/docs/KNOWN_ISSUES.md) | yes, outside `unsafe` | yes, apart from data races | no | no |
| Index out of range | stops the program | stops the program | stops the program | stops it in safe builds | undefined with `[]` |
| Shows where memory goes | `prismio aif` explains every allocation | no such report | escape analysis with `-gcflags=-m` | allocators are explicit | no such report |
| Calls C | directly | through `extern` and `unsafe` | through cgo | directly | directly |
| Stable language | no, pre-1.0 | yes | yes | no, pre-1.0 | yes |
| Third-party packages | very few | very many | very many | some | very many |

## Which one to choose

**You have slow Python.** If the slow part is arithmetic on NumPy arrays, try Numba first: it needs no new language. If you want to compile the Python you have, look at Cython or mypyc. Use Rust with PyO3 for a library that many people will depend on. Prismio suits the case between: you want to write one fast file, import it, and have no build setup. See [Speed up Python with Prismio](/guides/python).

**You want memory safety above all.** Choose Rust. Prismio's checks refuse many of the same mistakes with less to write, but not all of them yet.

**You are building a network service.** Choose Go or Rust. Prismio's [networking](/stdlib/networking) is experimental TCP only, on one thread, with no HTTP, TLS or DNS.

**You want native speed without managing memory by hand, for a tool or an experiment.** Prismio fits. The compiler places values on the stack, in a region or with one owner where it can, and counts references only where a value is really shared.

**You are writing a kernel or firmware.** Prismio builds [freestanding programs](/guides/freestanding), and its tests boot small kernels. Zig, C and Rust support far more hardware.

## How fast is it?

Prismio compiles through LLVM, as Rust, Zig and Clang do, so speed depends mostly on the program and not on the language. The project's suite runs the same workloads in Prismio, C++ and Rust, checks that the answers match, and publishes the ones Prismio loses. See the [benchmark results and method](https://prismio.org/benchmarks). They come from one Apple silicon machine; expect other ratios on x86-64.

## What it looks like

<!-- prismio-check: pass -->
```prismio
import std.io

struct Reading { sensor: String, value: Float }

// A borrowed parameter: the caller keeps its readings, and nothing here is freed by hand.
fn highest(readings: Vec<Reading>) -> String? {
    if readings.isEmpty { return none }
    let mut best = 0
    for i in 0..<readings.length {
        if readings[i].value > readings[best].value { best = i }
    }
    return readings[best].sensor
}

fn main() {
    let mut readings: Vec<Reading> = []
    readings.push(Reading { sensor: "roof", value: 31.5 })
    readings.push(Reading { sensor: "cellar", value: 12.0 })
    println(highest(readings) ?? "no readings")   // roof
}
```
