---
title: Speed up Python with Prismio
description: Import a Prismio source file from Python as a native module, with automatic builds, type conversion, exceptions and wheels.
status: experimental
version: "0.4.0"
lastUpdated: "2026-12-22"
tags: [guide, python, native, extension, performance]
related: [guides/calling-c, language/ffi, stdlib/vec, guides/ai-agents]
---

Write the slow part of a Python program in Prismio and import it. There is no build file, no binding code and no type declarations to repeat: `public fn` is the interface.

## A first module

Save this as `fastmath.psm`, beside your Python code:

<!-- prismio-check: pass -->
```prismio
// The arithmetic mean, or None for no values.
public fn mean(values: Vec<Float>) -> Float? {
    if values.isEmpty { return none }
    let mut sum = 0.0
    for v in values { sum = sum + v }
    return sum / (values.length as Float)
}

fn main() {}
```

Then import it:

```python
import prismio      # from here on, `import` also finds .psm files
import fastmath

print(fastmath.mean([1.0, 2.0, 6.0]))    # 3.0
print(fastmath.mean([]))                 # None
```

The first import builds the module; later ones reuse it, until the file or a Prismio file it imports changes. `main` is not needed; it is here only so that the example also builds alone.

A compiler error arrives as `prismio.BuildError`, with the compiler's own report. A Python module of the same name always wins over a `.psm` file.

## What can cross

| Prismio | Python |
|---|---|
| `Int`, `I8` to `I64`, `U8` to `U64`, `Usize` | `int`; one that does not fit raises `OverflowError` |
| `Float`, `F32` | `float` |
| `Bool` | `bool` |
| `String` | `str` |
| `Vec<T>` of those | takes any sequence, `bytes`, `array.array` or a NumPy array; returns a `list` |
| `T?` as a result | the value, or `None` |
| `Result<T, String>` as a result | the value, or raises `prismio.PrismioError` with the message |

Every argument is **copied**, and so is every result. A module pays off when it does much work for each call, and not when it is called millions of times with one number. An `array.array` or a NumPy array of the matching type is copied as a block; a list is converted one number at a time, which can cost more than the work itself.

A function that is generic, overloaded, takes an `inout` parameter or uses another type cannot be called from Python. Reading its name says why, and so does `python -m prismio build fastmath.psm`.

## Errors

An error that would stop a Prismio program raises an exception instead, and the module goes on working:

| In Prismio | In Python |
|---|---|
| an index out of range | `PrismioIndexError`, which is also an `IndexError` |
| division by zero | `PrismioZeroDivisionError`, which is also a `ZeroDivisionError` |
| `panic`, a failed `assert`, `expect` on `none` | `PrismioError`, a `RuntimeError` |

Three limits:

- What the failed call had allocated is not released. That matters only to a program that fails very often.
- An error in a task the module started with `spawn` still ends the process.
- A crash in C code the module calls is a crash of Python.

## Threads

Other Python threads run while a module is working. Calls into one module take turns; calls into different modules do not wait for each other.

## Give it to someone without a compiler

```bash
python -m prismio wheel fastmath.psm --version 1.0
pip install dist/fastmath-1.0-*.whl
```

The wheel holds the built library for the system and processor it was made on, and needs only the `prismio` Python package. A Linux wheel is tagged `linux_x86_64` or `linux_aarch64`, which PyPI does not accept; share it directly.

## Requirements

Python 3.9 or later on macOS or Linux, and Prismio 0.4 or later to build. Windows is not supported yet. The compiler is found through `PRISMIO`, then `PATH`, then `~/.prismio/bin`. Builds are kept in `~/.cache/prismio/python`, or beneath `PRISMIO_CACHE_DIR`.
