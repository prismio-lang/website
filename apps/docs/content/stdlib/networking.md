---
title: Networking
description: The std.net module — TCP listeners and streams that wait without holding the thread inside a task, with timeouts and explicit close.
status: experimental
version: "0.4.0"
lastUpdated: "2027-01-01"
tags: [standard-library, networking, sockets, tcp, async, tasks]
related: [stdlib, stdlib/poll, language/concurrency]
---

`import std.net`. TCP over IPv4 and IPv6. `accept`, `connect`, `read` and `writeAll` are `async fn`s: inside a task, one that has to wait lets the other tasks of the runtime run. In plain code, `join` calls one and blocks the thread.

<!-- prismio-check: pass -->
```prismio
import std.io
import std.mem
import std.net
import std.task.runtime

async fn echo(sink conn: TcpStream) {
    let mut buffer = Buffer(1024)
    while let Result.Ok(n) = await conn.read(buffer) {
        if (n == 0) { break }
        if let Result.Err(_) = await conn.writeAll(buffer, n) { break }
    }
    conn.close()
}

async fn ask(port: Int) {
    if let Result.Ok(conn) = await TcpStream.connect("127.0.0.1", port) {
        let question = Buffer.fromString("hello")
        if let Result.Ok(sent) = await conn.writeAll(question, question.length) {
            let mut answer = Buffer(16)
            if let Result.Ok(n) = await conn.read(answer) {
                println("sent ".concat(sent.toString()).concat(", heard ").concat(n.toString()))
            }
        }
        conn.close()
    }
}

fn main() {
    if let Result.Ok(server) = TcpListener.bind("127.0.0.1", 0) {
        let runtime = Runtime()
        scope(runtime) {
            spawn ask(server.port())
            if let Result.Ok(conn) = join server.accept() { spawn echo(conn) }
        }
        server.close()
    }
}
```

```text
sent 5, heard 5
```

## Reference

| Call | Returns |
|---|---|
| `TcpListener.bind(address, port, backlog = 1024)` | `Result<TcpListener, NetError>`; port `0` asks the system for a free one |
| `listener.port()` | `Int`: the port it listens on |
| `listener.accept(timeout = ...)` | `Result<TcpStream, NetError>` |
| `TcpStream.connect(address, port, timeout = ...)` | `Result<TcpStream, NetError>` |
| `stream.read(buffer, timeout = ...)` | `Result<Int, NetError>`: how many bytes are at the start of `buffer`, `0` once the peer has closed. The buffer needs a length |
| `stream.writeAll(buffer, count, timeout = ...)` | `Result<Int, NetError>`: writes all `count` bytes or fails |
| `stream.clone()` | A second handle to the same socket |
| `listener.close()`, `stream.close()` | Nothing. Closing is explicit: dropping a handle does not close its socket |

A `timeout` is a [`Duration`](/stdlib/time) and covers the whole operation. `NetError` is `TimedOut`, `Refused`, `Reset`, `AddressInUse`, `BadAddress`, `PermissionDenied`, `TooManyOpen`, `Unsupported`, `Cancelled` or `Other(code)`, with the system's own error number.

**A stream goes to a task.** A value bound from a call's result, as `conn` is above, is the binder's own, so `spawn echo(conn)` hands it over and the task closes it. `clone()` is for two tasks on one socket, one reading and one writing.

**Closing wakes a waiter.** If a stream is closed through one handle while a task waits on it through another, the waiting call fails with `NetError.Other`. Do not use any handle of a stream after closing it.

## Several threads

`Runtime()` runs its tasks on one thread, so no two of them run at the same moment. `Runtime(threads = 8)` runs them on eight.

<!-- prismio-check: pass -->
```prismio
import std.io
import std.task.runtime

struct Total { value: Int }

async fn sum(from: Int, sink out: Channel<Total>) {
    let mut total = 0
    for i in from..<from + 1000 { total = total + i }
    await out.send(Total { value: total })
}

fn main() {
    let totals = Channel<Total>(4)
    let runtime = Runtime(threads = 4)
    scope(runtime) {
        for part in 0..<4 { spawn sum(part * 1000, totals.share()) }
    }
    let mut all = 0
    for part in 0..<4 {
        match (join totals.receive()) {
            Result.Ok(total) => { all = all + total.value }
            Result.Err(_) => {}
        }
    }
    println(all.toString())
}
```

```text
7998000
```

- A task starts on whichever thread is free and stays on that thread until it ends. A thread with nothing to do takes tasks that have not started, but not one that is waiting. Long-lived tasks that become busy after starting can leave some threads with more work than others.
- The threads start when a scope first opens on the runtime. They are not stopped before the program ends; a later runtime with the same number of threads reuses them once no scope is open on the first.
- `threads` is from 1 to 1024. Anything else stops the program.

## Cancelling tasks

Name a scope with `as`, or keep the handle `spawn` gives, and call `cancel()`. A server's accept loop ends this way:

```prismio
import std.io
import std.net
import std.task.runtime

async fn serve(sink server: TcpListener) {
    while true {
        match (await server.accept()) {
            Result.Ok(conn) => { conn.close() }
            Result.Err(e) => { break }
        }
    }
    println("stopped")
}

fn main() {
    if let Result.Ok(server) = TcpListener.bind("127.0.0.1", 0) {
        let runtime = Runtime()
        scope(runtime) {
            let accepting = spawn serve(server)
            join pause(10)
            accepting.cancel()
        }
    }
}
```

```text
stopped
```

- `scope(runtime) as tasks` names the scope, and `tasks.cancel()` cancels every task in it. A task takes it as `sink tasks: TaskScope`, given with `tasks.share()`.
- `let t = spawn f(x)` gives a `Task`, and `t.cancel()` cancels that one.
- `scope(runtime, timeout = Duration.fromSeconds(5))` cancels the scope's tasks when the time runs out.

A cancelled task is not stopped where it is. Its waits answer, the one it is in and every later one: `pause` and `send` answer `false`, `receive` answers `ChannelError.Cancelled` and a socket operation answers `NetError.Cancelled`. It then returns as it would from any error. The scope's body, and threads of a plain `scope`, are not cancelled.

## Not available yet

- Names: addresses are numeric, so `"localhost"` is `BadAddress`. There is no DNS.
- UDP, Unix sockets, TLS and HTTP.
- Windows and WebAssembly: every call answers `Unsupported`.
- Moving a task that has started to another thread.
- A pool for blocking work: a task still may not block its thread.
