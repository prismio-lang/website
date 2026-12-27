---
title: The language server
description: How `prismio lsp` answers an editor from the compiler's own analysis, when it checks, what it keeps in memory, and how to test and measure it.
status: stable
version: "0.3.0"
lastUpdated: "2026-12-28"
tags: [lsp, ide, tooling, memory]
related: [tooling/ide-protocol, tooling/intellij-plugin, tooling/vscode-extension, compiler/cli]
---

An editor wants errors as you type, a type on hover, completion after a dot, rename. Teaching each editor the language means writing the language twice, once in Java for IntelliJ and once in TypeScript for VS Code, and keeping both in step with the compiler. `prismio lsp` avoids that: it answers all of it from the compiler's own analysis, over the Language Server Protocol, so every editor is a thin client. The IntelliJ plugin went from fifteen thousand lines of Java to eight thousand by deleting what the server now answers; the VS Code extension is 789 lines of TypeScript in `src/` (counted 2026-12-08).

## See it work

Ask the server what it says about a file, with no editor, by driving it the way the test client does:

```bash
python3 - <<'EOF'
import sys
sys.path.insert(0, "tests")
from lsp_client import LspClient
import pathlib, tempfile
root = pathlib.Path(tempfile.mkdtemp())
file = root / "demo.psm"
text = "fn add(a: Int, b: Int) -> Int { return a + b }\nfn main() -> Int { return add(1, missing) }\n"
file.write_text(text)
client = LspClient(["prismio", "lsp"], env={"PRISMIO_INTERNAL_HOSTED": "1"})
client.initialize(root.as_uri())
client.notify("textDocument/didOpen", {"textDocument": {"uri": file.as_uri(), "languageId": "prismio", "version": 1, "text": text}})
for d in client.diagnostics_for(file.as_uri())["diagnostics"]:
    print(d["range"]["start"], d["code"], d["message"])
client.shutdown()
EOF
```

```text
{'line': 1, 'character': 33} P4001 unknown identifier `missing`
```

`tests/lsp_client.py` is a complete client in 132 lines; the `lsp` tests in `tests/harness/tooling.py` are the reference for the behaviour below.

## What it answers

| Request | Comes from |
|---|---|
| diagnostics | `prismio check --partial`, per program |
| hover, definition, type definition, references, highlights, outline, workspace symbols, signature help, inlay hints, semantic tokens, folding, prepare rename, rename, code actions | the **semantic index** the same check writes (`--emit-index`) |
| completion | the compiler, asked at the cursor with a placeholder identifier in place of the word being typed (`check --complete`) |
| formatting, range formatting | `prismio fmt` |
| `build.ums` diagnostics | `prismio check build.ums` |
| `build.ums` completion | a table in `lsp/manifest.psm`, tested against what the manifest loader accepts |

Everything else answers `-32601`. Capabilities are advertised only for what works. Positions, including the parameter offsets in signature help, are in the encoding agreed at `initialize`: `utf-8` if the client offers it, else `utf-16`.

**A definition in the library** is a position in the source a compiled module carries. A `.plib` is binary (its header holds NUL bytes, which a Prismio `String` cannot), so the server asks the compiler for the text, `prismio library-source <file.plib> <module>`, writes it once into its scratch directory, with a folder for each segment of the module name (`std.core.display` becomes `stdlib/std/core/display.psm`, apart from `std.io.display`), and answers with that file. Going to definition on `import std.io` opens that module's source the same way.

**Completion is ordered and trimmed, not listed.** Each item carries a `sortText` from the compiler's `rank`: a type's own members before a free function that takes the value first (offered as a method, its receiver left out of the call), a local before the program's names before the library's, and library names from a module the file does not import last, with the import attached. A `private` or `internal` declaration is offered only where the language lets the file name it, the `__builtin_*` functions only to a file of the library, and the machine-level modules (`std.sys.raw`, `std.sys.asm`, `std.sys.port`, `std.sys.syscall`) only to a document that imports them. Overloads are one item; a function is inserted as a snippet with a placeholder for each parameter, and a struct literal's field name completes to the fields not yet set (the server writes the placeholder as `ixcursor__: 0`). An added `import`, from completion or from the quick fix, goes among the file's imports in sorted order and moves none of them; a file with no imports takes it on the first line, or below its `module` header. The details are in `IDE_PROTOCOL.md`.

**Hints name what was written.** A parameter-name hint is given for an argument the author wrote, in a function of more than one parameter: not the receiver of `xs.contains(3)` (written before the dot), not a call sema made up (`println(x)` is split into one write per value), and not the one parameter of `println(value)`.

## Which program a file belongs to

The compiler cannot check a module alone: its imports resolve against the program's entry directory and the program's modules share names. The server therefore decides, in `lsp/projects.psm`, which program to check and passes the open files as overlays:

1. a file that declares `fn main(` is a program;
2. a module of the standard library in a checkout is checked alone, under its path below `std/` (`--module std.map.hash`);
3. otherwise the targets of the nearest `build.ums`: first the one whose directory holds the file, nearest first, then the others in the order the manifest declares them;
4. otherwise a program that imports it, found from the file's directory upward to the manifest's directory (or the workspace folder), the first by name;
5. otherwise the file alone.

A candidate is only a guess until it is checked. If the program never reads the file (the compiler says `P1075`), the file moves on to the next candidate, and keeps the one that reads it.

A manifest that does not validate still names its targets. If no target can be read from it at all, its own diagnostics are shown on `build.ums`, and a file whose program is therefore unknown gets only lexer and parser errors. Each manifest is read once per change of the file (size and time), not once per request: see the memory section for why.

## When it checks, and what waits

Each check is a child process, `prismio check`. The compiler's frontend keeps module-level state that cannot be reset between runs and is not garbage collected, so calling it inside a long-lived server would leak with every keystroke. A child that crashes takes nothing with it, and one that is no longer wanted is killed.

Each open document's text lives in a file in the server's scratch directory. The compiler reads files, so this is the one copy there is to keep, and the server holds no document text in memory, where replacing it could leak. A check gets the text as overlays, from copies of those files taken when it starts, so typing does not change what it is reading.

- **Typing.** A check starts after 150 ms of quiet, or 600 ms after the oldest unchecked change. An edit during a check kills it, but never twice in a row: the second run finishes and publishes, with the document version of the text it read. Diagnostics therefore keep arriving while you type.
- **Limits.** A check that runs for more than 60 s is stopped. A check that fails or crashes publishes nothing, so the last answer stays, and it is not tried again until something changes.
- **Saving and disk changes.** Saving an unchanged open file starts no check; saving `build.ums` does. A file reported as changed that looks as it did when last read starts none either.
- **Other open files.** After a check the server asks a client that supports it to refresh inlay hints and semantic tokens, since another file's answers may have changed.
- **Several programs.** A file's diagnostics are the union of what every program that reads it last said, so one program's check does not clear another's.
- **Requests** that need the index wait until it matches the current text.

**Completion is a second child**, so hover and the other requests are answered while it runs. One runs at a time: `$/cancelRequest` or a newer completion stops it. One attempt may take 8 s, after which the answer is the keywords.

**References and rename** of a name other files can see cover every checked program that reads its file, and every target of that file's manifest. Rename is refused when one of those programs cannot be checked, or has a syntax error or unreadable import where a use of the name could be, or uses the name where it resolves to nothing. A local, a parameter, a private declaration or a library name is answered from one program.

The scratch directory is `prismio-lsp-<pid>` under the temporary directory. The server removes it on exit, and at start removes those left by servers that were killed.

## Memory: the rules the server is written by

A language server lives for hours and is asked something hundreds of times a minute. Prismio has no garbage collector, so a leak per request is a process that the operating system eventually kills. The first version leaked 2.2 GB after twenty edits of a 99 KiB file. What it is held to now, by `lsp_features_memory` in `tests/harness/tooling.py`: 130 rounds of six requests on a 99 KiB document grow the server by less than 6,000 KiB.

1. **The server is its own program, `prismio-lsp`**, not part of the compiler binary. The ownership analysis is whole-program and shares one allocation site per library function; the compiler stores `substring` and `concat` results in containers all over its source, so linked into it every string the server read was treated as escaping and never released. `prismio lsp` starts the program beside it, so the command is unchanged.
2. **A `String` function allocates on every path.** `return "".clone()`, never a literal on one path.
3. **Keep changing text in `Vec` elements.** Replacing an element releases the old value, as does assigning a local `let mut`. Two things do not: storing into a struct field through `self`, and `push` followed by `removeAt` on a `Vec<String>`. This is why `analysis.psm` and `completionrun.psm` keep their strings in a `cells` vector.
4. **`slice`, not `substring`, on a large parameter.** A `substring` of the document inside `completionItems` made the whole program treat the document as never released: every request path that passed it on leaked a copy, including hover, which never completes anything. `slice` is the same cut by another route.
5. **A `for line in readLines(path)` left by `return` or `break` leaks a descriptor and a 64 KiB buffer.** Bind `let mut lines = readLines(path)`, iterate `lines`, and call `lines.close()` before leaving early. `--verify` cannot see it (the memory is the C runtime's): the process's RSS grew 66 KiB per request, linearly.
6. **Never load a manifest on a request path.** `umsLex` over the repository's own `build.ums` leaks about 20 KB a call (a `Vec` of structs that hold strings is not released), which is nothing for `prismio build` and fatal for a server. Diagnostics for a manifest run in a child (`prismio check build.ums`) and the program a file belongs to is cached per manifest change.

### How to measure it

Build the server alone with the allocation ledger, in a packaged layout, and drive it with the test client:

```bash
prismio build lsp/main.psm --verify -o /tmp/lspv
```

Read **peak live bytes** in the ledger printed at exit, not the leaked count (parked values read as released), and watch the process's resident set (`ps -o rss= -p <pid>`) over a few hundred requests. A per-request-type loop finds the culprit fast: when one kind of request is clean and another leaks, stub the callee and see which stub clears it. Build in the checkout, not a copy of it: a copy changed which program a file belonged to and changed the numbers.

## Latency

Measured on 2026-12-27 on an Apple silicon Mac. A check is what stands between an edit and its diagnostics, so its cost is given in instructions, before and after the compiler speed-up:

| `check --partial` of | Before | After |
|---|---|---|
| the compiler | 21.4 G | 9.8 G |
| the compiler, writing the index | 34.3 G | 15.9 G |
| the language server | 2.3 G | 1.1 G |
| the language server, writing the index | 3.3 G | 1.7 G |

| Request | Time |
|---|---|
| hover on `src/sema/checker.psm` | 17 ms |
| completion on `src/sema/checker.psm` | 726 ms |
| completion on `lsp/server.psm` (before the speed-up) | 285 ms |
| hover while a completion runs | 2 to 11 ms |
| cancelling a completion | 1 to 9 ms |

What would make a check cheaper still is listed in `docs/LSP_PLAN.md`.

## What the index must name

The editor can only say what the index recorded, and the index (`src/index/`) is held to the compiler's own corpus: `tools/check_index.py` runs it over its default programs (627 on 2026-12-28: the `tests/test_*.psm` and hosted benchmark programs, the language server, 50 standard-library modules and the compiler) and fails on a reference that points at the wrong name, at a declaration that does not exist, or at nothing. When an editor misses a name, the fix is a reference in the walker, not a table in a client. Held to the IntelliJ plugin's resolver over the checkout's tests (3,961 names), the first run found sixty the index lacked: a trait's name in `Trait.method(x)`, a field through a `Ptr<mut T>`, an `extern fn`'s result type, a parameter pack's name, `made<Int>()` and `mapNew<K, V>()` with the types in the brackets, `Maybe<Int>.None` and `Shape<Int>.Rect { }` (also in a pattern), and the constants a folded `Array<Int, N * N>` or `grid.length` named. Several are a name sema folded away or rewrote, so the walker reads the text where the tree has nothing.

### Syntax the parser rewrites

Several 0.3.0 spellings reach the index as something else, because the parser lowers them before sema sees them: a struct written inside another is a top-level struct named `Owner$$name`, a pattern is a run of `let`s, a tuple is `Tuple2<…>`, and `?`, `if` and `match` as values leave hidden `$qN` and `$vN` variables. The index is the editor's only view, so it has to undo each one, and the corpus check holds it to the text:

- **A nested struct** is indexed under its owner (`container` is the owner), by the path a program writes (`Window.Limits`), with its fields found under that path too, so `win.size.w` points at the field `w`. An inline struct (`size: struct { w: Int }`) has no name of its own to point at, so its fields sit inside the field `size`, whose type is shown as `Window.size`. Completion after `Window.` lists the structs written inside `Window`.
- **A pattern's new name** (`y: why`) is a local at the name the program wrote: the lowered `let` is positioned there, and the field it reads from stays at the field.
- **A tuple** prints as `(Int, String)` in hover, hints and the compiler's messages, not `Tuple2<Int, String>`.
- **Hidden variables** never appear: they have `$` in their names, and a declaration is recorded only if its name is where the node says it is.

`prismio fmt` needed one rule for the new syntax: a `..` that ends a pattern (`{ x, .. }`) is a word of the list and keeps its spaces, where a range (`0..n`) closes up.

## Windows

One index can hold one file in two spellings: `C:/work/a.psm` (the path an overlay was given as) and `C:\work\a.psm` (the compiler's own join of an import). The server compares paths as text after `pathCanonical` (forward slashes, an upper-case drive letter), and the compiler keys an overlay by the same spelling (`overlayKey` in `src/driver/imports.psm`); before that, a module open in the editor was never found to belong to the program that imports it, and every reference from the other file was missing. `prismio lsp` is a launcher that runs the server: Windows has no `execvp`, and `_execvp` exits the launcher at once with status 0, which an editor reads as the server ending, so the Windows `proc_exec` waits for the program and exits with its status. A wait (`std.task.poll`) follows the clock rather than counting 1 ms sleeps, which last 15 ms on Windows. The `lsp` fixtures ran there with two checks honestly skipped (a killed check needs a POSIX shell script; the server's memory is measured through `ps`). The whole suite ran on the Windows 11 ARM64 VM on 2026-11-03: 726 of 727 passed, the one failure being a link error in `test_298_ptr_atomics` (an under-aligned 64-bit atomic needs a `__atomic_*` library Windows does not have), and no editor has been run on Windows yet. A path in another spelling (an 8.3 name, a directory in another case) still names a different file to the server.

## If you are changing this

The server is `lsp/`. `server.psm` is the loop; `analysis.psm` is one check in flight and `completionrun.psm` one completion. Beside them:

| Module | Holds |
|---|---|
| `programs.psm` | the programs checked or waiting, and which files each read |
| `findings.psm` | what each program's check said, and a file's union of them |
| `shared.psm` | references and rename across programs |
| `scratch.psm` | the scratch directory and the removal of dead servers' |
| `stamps.psm` | what each file looked like when last read |
| `toolchain.psm` | what is asked of the compiler once: keywords, tags, library modules |
| `importlines.psm` | where a new `import` goes |
| `signature.psm` | where each parameter is in a signature |

- Add a feature to `lsp/features.psm`, read the index through `lsp/index.psm`, and add the request to `isFeature` and `writeProviders` in `lsp/server.psm`. A place in the document is converted between the compiler's byte columns and the client's encoding in `lsp/positions.psm`.
- Positions in the index are 1-based lines and UTF-8 byte columns; a declaration's name span is the AST node's span except for `let mut` and `inout`, where it is the keyword and `ixNameToken` scans forward.
- Run `tools/check_index.py` after a change to `src/index/`, with a compiler that is not named `prismio`.
- Run the server's tests after any change, naming each one: `prismio suite lsp lsp_programs lsp_schedule ...` (`-k lsp` matches only the test called `lsp`). They are `lsp`, `lsp_manifest`, `lsp_workspace`, `lsp_programs`, `lsp_schedule`, `lsp_triggers`, `lsp_reliability` and `lsp_features_*`; `lsp_features_memory` holds the memory limit.
