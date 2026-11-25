---
title: Input and output
description: std.io -- print, println, eprint and eprintln over every builtin type and any Display type, and standard input as lines, tokens or bytes.
status: stable
version: "0.3.0"
lastUpdated: "2026-11-25"
tags: [standard-library, io, print, console, input, lines, tokens, readLine]
related: [start/hello-world, stdlib, stdlib/fmt, stdlib/filesystem, stdlib/option, cookbook/cli-arguments, language/ffi]
---

Console output has four public functions: `print`, `println`, `eprint` and `eprintln`. Each takes **any number of values**, of any builtin type or the optional of one, and is written in the shipped `std.io` source modules. **`import std.io` is required**, like any other module; it is one of the library's [capabilities](/language/prelude), not part of the language. That is deliberate: a program that names no I/O carries none, which is what lets a target with no stdout link at all.

```prismio
print("value: ")
println(42)
println(3.5)
println(true)
println('A')
```

The functions write to the descriptor directly — stdout for `print`/`println`, stderr for `eprint`/`eprintln` — with no buffering in between. Newline variants append a line ending; non-newline variants leave subsequent output on the current line.

## String output

```prismio
print("progress: ")
println("done")
```

`print` and `println` accept `String`. Their parameters borrow, so printing does not consume the caller's owned string.

## Several values in one call

`print` and `println` accept more than one value. A space goes between them, as in Python:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    print("Total: ", 5)
    println()
    println("x", 1, true, 'c', 2.5)
    return 0
}
```

```
Total:  5
x 1 true c 2.5
```

`println()` with no arguments writes the line break on its own, which is how the
first line above ends. `eprintln()` does the same on stderr.

### Choosing the separator

`separator(...)` as the **last** argument replaces the space:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    println(1, 2, 3, separator(", "))
    println("a", "b", separator(""))

    let bar = " | "
    println("x", "y", "z", separator(bar))
    return 0
}
```

```
1, 2, 3
ab
x | y | z
```

It takes a String literal or a name. The separator is written once per gap, so a
call in that position -- `separator(n.toString())` -- is refused rather than run
repeatedly; bind it to a `let` first and pass the name.

### What this is, and is not

`print`, `println`, `eprint` and `eprintln` are [variadic functions](/language/variadics): one function per call shape, with no array and no length at run time. A statement with two or more values, or one that ends in `separator(...)`, is also rewritten by the compiler into the single-value calls you would have written yourself, and that is where the separator comes from:

```prismio
print(a)
print(" ")
print(b)
print(" ")
print(c)
```

Each value goes through the one-value form of the same function, so a type that cannot be printed is reported at that value.
The trailing `println` keeps its name rather than becoming `print` plus a
newline, so a line still costs one write.

Two consequences worth knowing:

- **Your own declaration wins.** A program that declares `fn print(a: String, b: String)` is calling that, not being rewritten around it. A pack call that is not a statement -- `print(...args)` inside a variadic function of your own -- is the function itself, and writes the same text. The same is true of `separator`: declare a function with that name and the marker turns itself off.
- **The pieces are separate writes.** `println("a", "b")` reaches the descriptor as three writes rather than one, so another thread printing at the same time can land between them.

## Colour

`print` writes exactly the bytes it is given, so coloured output is a String carrying ANSI escape sequences. [`std.term`](/stdlib/term) builds them — `println("error:".red().bold())` — and says whether stdout will show them; `"\e[31m"` writes one by hand.

## Standard error

`eprint` and `eprintln` write to stderr instead of stdout.

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    eprintln("scanning 3 files")
    println("result: 42")
    return 0
}
```

They exist so that a program whose **stdout carries a format** can still say
something to the person watching without corrupting it. Anything a caller may
pipe into another tool -- a manifest, JSON, a column of numbers -- is a format in
this sense, and a progress line printed alongside it is no longer parseable
output. The compiler's own host-routing banner is on stderr for exactly this
reason: while it printed to stdout it prefixed `aif --manifest` and broke that
format's one guarantee, that its first line is `aif-manifest 1`.

`eprint` and `eprintln` accept every type their stdout twins do, and take several
values in one call in the same way. A status line counts things — the compiler
uses one to report how many standard-library modules it rebuilt beside a
project-local toolchain:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    eprint("rebuilt ")
    eprint(14)
    eprintln(" modules")
    return 0
}
```

The types are the same list as stdout's -- one list serves all four functions -- and that is the point of it: `eprintln("count: ", n)` splits into an `eprint` of the text and an `eprintln` of the value, so a type missing from stderr would turn a working stdout line into a diagnostic the moment it moved there.

## What can be printed

The four functions accept these types, and the optional of each. The argument's exact type is what is checked; there is no runtime `Any` conversion, and a value of another type is refused.

| Value type | No newline | With newline |
| --- | --- | --- |
| `String` | `print` | `println` |
| `Int` (`I32`), `I8`, `I16`, `I64`, `Isize` | `print` | `println` |
| `U8`, `U16`, `U32`, `U64`, `Usize` | `print` | `println` |
| `Float` | `print` | `println` |
| `Bool` | `print` | `println` |
| `Char` | `print` | `println` |
| any of the above as `T?`, `String?` included | `print` | `println` |

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let code: U8 = 255
    let bytes: U64 = 4294967296
    println(code)
    println(bytes)
    return 0
}
```

The types are exact, not implicit integer promotion. Arithmetic and assignment still require compatible widths, while output preserves the complete signed or unsigned value without a narrowing cast.

`Char` is byte-sized in 0.1, so its overload is not a complete Unicode scalar-output API. String source/runtime encoding details should be handled through the documented string/FFI contract.

## Formatting values

Pass the parts to one call, or interpolate them into one string with `${}`:

```prismio
println("items: ", items.length, separator(""))
println("items: ${items.length}")
```

For application-specific rich formatting, write typed helper functions or use a carefully declared foreign formatting wrapper. Avoid C variadic APIs unless a stable adapter fixes the signature because source-level FFI variadics are not documented.

## Printing your own types

A type of your own prints once it has an `impl Display`; `import std.io` is the only import. A `String?` prints as its value, or as `none`.

<!-- prismio-check: pass -->
```prismio
import std.io

struct Version {
    major: Int,
    minor: Int
}

impl Display for Version {
    fn show(self) -> String {
        return "${self.major}.${self.minor}"
    }
}

fn main() {
    let version = Version { major: 1, minor: 4 }
    let missing: String? = none
    println(version)                  // 1.4
    println("built:", missing)        // built: none
}
```

## What "printed" guarantees

`print` writes the whole string, or stops because the descriptor refused it.

That is worth stating because the underlying `write` does not promise it. It returns how many bytes it took, and fewer than asked for is an ordinary outcome rather than an error — most visibly on a descriptor someone set `O_NONBLOCK` on, which is a property of the open file description and so is inherited across `fork`/`exec` and shared by every duplicate of it. `std/io.psm` resumes from where a short write stopped, and reissues when a write was interrupted by a signal before it moved any bytes.

A descriptor that refuses outright ends the attempt rather than spinning on it. These are `write_all` semantics, not polling: a non-blocking descriptor that has no room right now is *not* waited on, because blocking inside `print` on a descriptor its owner deliberately made non-blocking is not the caller's intent.

**A broken pipe is a signal, not a return value.** Nothing in the runtime ignores `SIGPIPE`, so a program whose reader has gone away dies of the signal, exactly as `cat` does in the same position. This is what a filter should do, and no error handling in `print` would run instead.

## Errors and buffering

There is no buffering to select or flush: output reaches the descriptor on each call. One consequence is worth relying on — `stdout` and `stderr` cannot reorder relative to each other, so a status line on stderr always lands where it was written relative to the surrounding stdout.

The 0.1 print functions do not expose a structured recoverable I/O result or a writer handle. A caller that must know whether every byte arrived cannot learn it from `print`.

`Float` is the one value type still formatted in C, because its formatter parses candidates back with `strtod`; every other overload formats in Prismio. A Float prints with at most fifteen significant digits, so `println(0.1 + 0.2)` prints `0.3` — see [float text](/stdlib/strings#float-text).

`std/io.psm` is an output module. Formatted output beyond interpolation, error objects, and pluggable writers are not part of the 0.1 standard library.

## Standard input

Input comes with the same `import std.io`. A program that reads what is piped into it — a filter, a line counter, a tool that takes a list on stdin — reads it with plain functions: `readLine()`, `readInt()`, `inputLines()`. There is no `stdin` to name first, since a process has one. A program that only prints carries none of the reading code. Files are
[`std.fs`](/stdlib/filesystem): `readFile`, `writeFile`, `appendFile`, and `readLines` for a file read a line at a time.

```prismio
import std.io

// Counts the lines, words and bytes of whatever is piped in.
fn main() {
    let mut lines = 0
    let mut words = 0
    let mut bytes = 0
    for line in inputLines() {
        lines = lines + 1
        bytes = bytes + line.length
        for word in line.split(' ') {
            if (word.isNotEmpty) { words = words + 1 }
        }
    }
    println("${lines} lines, ${words} words, ${bytes} bytes")
}
```

```text
$ printf 'the quick brown fox\r\njumps over\n\nthe lazy dog' | ./count
4 lines, 9 words, 41 bytes
```

The input has four lines. The empty third line is a line, and the last one counts even though nothing ends it. The byte count leaves out the terminators, including the `\r` of the Windows-style first line.

### Ways to read

| Call | Returns | Use it for |
| --- | --- | --- |
| `inputLines()` | an iterator of `String`, for `for line in` | every line, in order — the usual case |
| `readLine()` | `String?`: the next line, or `none` at the end of input | one line on demand: a header, a prompt's answer |
| `prompt(text)` | `String?`: `text` is written first, then a line is read | asking a question |
| `readInt()`, `readFloat()` | `Int?`, `Float?`: the next line as a number | a count or a measurement on a line of its own |
| `readIntResult()`, `readFloatResult()` | `Result<Int?, InputError>`, `Result<Float?, InputError>` | telling a number, the end of input, a line that is not a number and a failing descriptor apart |
| `readLines()` | `Vec<String>`: every line not yet read | input you want all of, at once, as lines |
| `tokens()` | an iterator of `String`, for `for token in` | whitespace-separated values, read as the loop reaches them |
| `readToken()` | `String?`: the next token, or `none` | one value on demand, wherever the line breaks fall |
| `readTokens()` | `Vec<String>`: every token not yet read | a small list of tokens, all at once |
| `readAll()` | `String`: everything not yet read, terminators included | input that is one document rather than lines |
| `readByte()` | `U8?`: the next byte, or `none` | a binary format, a byte at a time |
| `readBytes(count)` | `Vec<U8>`: the next `count` bytes, fewer if the input ends first | a fixed-size record |
| `readAllBytes()` | `Vec<U8>`: everything not yet read, byte for byte | binary input, or input that is not text |
| `readText(count)` | `String`: `readBytes(count)` as text | a body whose length a header announced |
| `waitForInput(milliseconds)` | `Bool`: whether a read would not wait | acting on a burst of input once, not on each piece |

There is no `stdin` value to call them on: a process has one standard input, so each is a function of its own. There is no fallback variant of any of them — `??` is the fallback, as in `readLine() ?? "stranger"` — and no `atEndOfInput()`: ask for the next item and `none` says the input is over, or let a `for` loop end on its own.

**A line never carries its terminator.** `\n` and `\r\n` both end a line, and neither is part of it. A last line with no terminator is still a line, so `"a\nb"` and `"a\nb\n"` are the same two lines, and an empty input has none.

**A token is a run of anything but space, tab, `\n` and `\r`**, the whitespace `trim` and `splitWhitespace` mean. Looking for one skips the whitespace before it, line ends included, and the byte after it is left unread: `readToken()` followed by `readLine()` gives the rest of that line, the way `cin >> x` followed by `getline` does.

**All of them share one cursor, so they can be mixed.** Each begins exactly where the one before stopped: a `readLine` followed by `readAllBytes` gives the rest of the input after that line, and a `readToken` followed by `readAll` gives what comes after the token. There is one 64 KiB buffer behind them, and no call has a buffer of its own.

#### Numbers, a token at a time

`readInt` reads a *line*. For input laid out in tokens — a count, then that many values on lines of their own or all on one — read the tokens and convert them. `tokens()` reads one when the loop reaches it, so the whole input is never held:

<!-- prismio-check: pass -->
```prismio
import std.io

// Input: a count, then that many numbers, wherever the line breaks fall.
fn main() {
    let count = (readToken() ?? "0").parseInt() ?? 0
    let mut sum = 0
    let mut seen = 0
    for token in tokens() {
        if (seen == count) { break }
        sum = sum + (token.parseInt() ?? 0)
        seen = seen + 1
    }
    println(sum)
}
```

```text
$ printf '5\n10 20 30\n40 50\n' | ./sum
150
```

#### When the difference matters

`readInt()` is `none` at the end of input and also for a line that is not a number. That is the right amount of detail for a script, and `readInt() ?? 18` is all it takes. A program that must tell them apart asks for `readIntResult()`, which keeps four outcomes distinct:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() {
    loop {
        match (readIntResult()) {
            Result.Ok(value) => {
                if (value == none) { break }
                println("number: ", value ?? 0)
            }
            Result.Err(problem) => {
                match (problem) {
                    InputError.NotANumber => { println("skipped a line that is not a number") }
                    InputError.Io => {
                        eprintln("standard input failed")
                        break
                    }
                }
            }
        }
    }
}
```

```text
$ printf '12\nhello\n7\n' | ./numbers
number: 12
skipped a line that is not a number
number: 7
```

`Ok(none)` is the end of input, `Err(NotANumber)` is a line that was read and is not a number (consumed, as `readInt` consumes it), and `Err(Io)` is the descriptor failing, which `readInt` and `readLine` cannot tell from the end. `readFloatResult()` is the same for a `Float`.

#### Length-prefixed messages

`readText` and `readBytes` read through the same buffer as the lines, so a header can be read with `readLine` and the body it announced with either one: `readText` when the body is text, `readBytes` when it is not. That is how the Language Server Protocol frames its messages: `Content-Length: 12`, a blank line, then exactly twelve bytes — which may themselves contain newlines, so a line-based read would have changed them.

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let header = readLine()
    let blank = readLine()
    let length = expect(header).replaceAll("Content-Length: ", "").parseInt().unwrapOr(0)
    let body = readText(length)
    println(body.length)
    return 0
}
```

```text
$ printf 'Content-Length: 11\r\n\r\nhello\nworld' | ./message
11
```

A `String` ends at its first NUL byte, so `readText` cuts there (the bytes are still consumed); `readBytes` returns a `Vec<U8>` and keeps every byte, NUL and invalid UTF-8 included. To wait for input *and* something else — a child's output, say — use [`waitReadable`](/stdlib/poll) with descriptor `0`; it counts bytes already in the buffer as ready, which `waitForInput` does too.

#### An optional line prints, and has a fallback

`readLine` and `prompt` answer a `String?`, because the input may have ended. An optional prints as its value, or as `none`, so the usual first look at a line needs no test:

<!-- prismio-check: pass -->
```prismio
import std.io

// The first line is a title; everything after it is the body.
fn main() {
    let header = readLine()
    println("Your message:", header)
    println("body:", readAll().length, "bytes")
}
```

```text
$ printf 'Report\nline one\nline two\n' | ./report
Your message: Report
body: 18 bytes
$ ./report < /dev/null
Your message: none
body: 0 bytes
```

When the program should not go on without a line, ask for the value or the fallback instead of testing:

<!-- prismio-check: pass -->
```prismio
import std.io

// Reads a name and an age, each on a line of its own.
fn main() {
    let name = readLine() ?? "stranger"
    let age = readInt() ?? 0
    println("hello, ${name}")
    println("next year:", age + 1)
}
```

```text
$ printf 'Ada\n36\n' | ./hello
hello, Ada
next year: 37
```

`readInt` is `none` at the end of input and also when the line is not a number (spaces around it are ignored); the line is consumed either way. `??` gives it a default, and a comparison with `none` takes the two cases apart:

<!-- prismio-check: pass -->
```prismio
import std.io

fn main() -> Int {
    let title = readLine()
    if (title == none) {
        eprintln("no input")
        return 1
    }
    println("title: " + expect(title))
    return 0
}
```

In a loop, prefer `inputLines()` to calling `readLine()` repeatedly: each `String?` is a test and an unwrap, and the iterator hands the line over bare.

### How fast

Input is read 64 KiB at a time into one buffer in the runtime, and each line is found in memory with `memchr` and copied out, so a line costs a scan and a copy rather than a system call. A line longer than the buffer arrives whole. Counting the lines of a 118 MB, 3-million-line file takes 134 ms, against 156 ms for C++'s `getline` and 274 ms for Rust's `lines()`. Counting lines and words together takes 212 ms, against 450 ms and 606 ms.

Every line is released when the loop moves on: the counting example above measures `0 leaked` under `--verify`.

### Limits

- **The text reads stop at a NUL.** A line, a token and the text from `readText` are `String`s, and text after a NUL byte is not part of them. `readByte`, `readBytes` and `readAllBytes` keep everything.
- **One call returns at most 2 GiB - 1 bytes** of `readBytes` or `readAllBytes`; call again for the rest.
- **Each call is atomic; a pair of calls is not.** Two tasks reading at once never tear or repeat an item — each line, token or byte goes to exactly one of them — but `inputLines()` asks "is there another?" and then takes, and the other task can take what the first one found. Give the input to one task.
- **The descriptor directly bypasses the buffer.** `Stream { descriptor: 0 }.readAll()` from [`std.process`](/stdlib/process) reads descriptor 0 itself and skips whatever these reads have already buffered. Use one or the other.
- **Output is not buffered, so a prompt is already on screen.** `print` writes straight to descriptor 1; there is nothing for `prompt(text)` to flush before it blocks.
- No line editing. `prompt(text)` writes the text and reads a line; nothing edits it.

To read a *file* a line at a time, use [`readLines`](/stdlib/filesystem#reading-a-file-a-line-at-a-time) from `std.fs`, which uses the same reader.
