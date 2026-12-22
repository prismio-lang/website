---
title: Prismio guides
description: Practical guides for organizing Prismio programs, integrating C, reasoning about memory, and developing the self-hosted compiler.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-10"
tags: [guides, intellij, modules, ffi, c, aif, compiler]
related: [tutorials, language, cookbook]
---

Guides connect multiple reference rules into a maintainable workflow. They assume the reader already knows the basic syntax and call out experimental or foreign-code boundaries explicitly.

## Application development

- [Use Prismio in IntelliJ](/guides/intellij) installs the plugin, points it at a compiler, starts a project, and runs and checks code from the editor.
- [Write Prismio with an AI agent](/guides/ai-agents) is a compact, compiler-checked page to put in a coding agent's context.
- [Organize source with modules](/guides/modules) explains entry-rooted dotted imports, wildcard imports, flattened names, and project layout.
- [Speed up Python with Prismio](/guides/python) imports a Prismio file from Python as a native module.
- [Calling C from Prismio](/guides/calling-c) compiles your own C into a program with a `native` block, calls it through `extern fn`, and shows when the build recompiles it.
- [Call C with ownership contracts](/guides/ffi) covers exact ABI declarations, borrow/consume/retain contracts, and wrapper design.
- [Freestanding programs](/guides/freestanding) builds a program with no operating system under it, boots it under QEMU, and lists what it cannot use yet.
- [Freestanding benchmarks](/guides/freestanding-benchmarks) measures Prismio against C and Rust on that machine in exact guest instructions, and explains how to read the table.
- [Choose memory intent with AIF](/guides/memory-and-aif) starts from stable ownership, inspects allocation evidence, and adds experimental constraints only when measured.

## Compiler development


Guides are task-oriented rather than normative. Follow their links into the [language reference](/language) for syntax and the [specification](/specification) for conformance requirements. For a small copyable program, use [verified examples](/examples); for one focused integration task, use the [cookbook](/cookbook).

