import React from 'react';
import {Binary, Braces, Bug, FileCode2, FileJson2, FlaskConical, Link2, PencilRuler, Workflow} from 'lucide-react';

const UMS_SOURCE = `project {
    name = "xefy"
    version = "0.1.0"
    prismio = "0.3.0"
    license = "Apache-2.0"
}

build {
    defaultProfile = release
}

profiles {
    debug {
        optimization = none
        debugInfo = true
    }

    release {
        optimization = performance
    }
}

targets {
    executable("xefy") {
        entry = "src/main.psm"
    }
}

commands {
    command("verify") {
        description = "Acceptance gate"
        build("xefy")
        run("xefy")
    }
}`;

// Colour by word; anything not listed is a plain key or value name.
const WORD_CLASS: Record<string, string> = {
    project: 'text-indigo-400 font-medium',
    targets: 'text-indigo-400 font-medium',
    commands: 'text-indigo-400 font-medium',
    profiles: 'text-indigo-400 font-medium',
    executable: 'text-sky-300 font-medium',
    command: 'text-sky-300 font-medium',
    description: 'text-sky-300',
    build: 'text-sky-300',
    defaultProfile: 'text-sky-300',
    optimization: 'text-sky-300',
    debugInfo: 'text-sky-300',
    run: 'text-sky-300',
    args: 'text-amber-300',
};

// A string, a word, punctuation, or a run of anything else (whitespace). Whitespace is kept so indentation survives.
const TOKEN = /("[^"]*")|([A-Za-z_]\w*)|([{}()=,])|(\s+|.)/g;

// Runs once at build time: this is a server component, so the page ships finished spans, not a tokenizer.
function highlight(line: string): React.ReactNode[] {
    return Array.from(line.matchAll(TOKEN), (m, i) => {
        const [text, str, word, punct] = m;
        const cls = str ? 'text-[#47d7b5]' : word ? (WORD_CLASS[word] ?? 'text-zinc-300') : punct ? 'text-zinc-500' : undefined;
        return (
            <span key={i} className={cls}>
                {text}
            </span>
        );
    });
}

const UMS_LINES = UMS_SOURCE.split('\n');

const TOOLING = [
    {
        icon: FileJson2,
        title: 'Structured diagnostics',
        copy: 'prismio check runs the real frontend without generating code. JSON Lines diagnostics carry P#### codes, severity, files, and UTF-8 source spans. The codes are not stable yet and can change before 1.0.',
    },
    {
        icon: PencilRuler,
        title: 'Language server and formatter',
        copy: 'prismio lsp speaks LSP 3.17 and reports the compiler’s own P#### diagnostics, with hover, go to definition, completion, and semantic tokens. prismio fmt --check gives CI the formatting an editor applies, for source files and for build.ums.',
    },
    {
        icon: FlaskConical,
        title: 'Tests in the language',
        copy: 'prismio test runs every @test function in a process of its own. @test(traps: "words") expects a trap, and @expect("P4xxx") states the diagnostic a program must be refused with.',
    },
    {
        icon: Bug,
        title: 'Native debugging',
        copy: '-g emits DWARF line tables, functions, scopes, locals, and struct layouts for LLDB and GDB. On macOS, the compiler writes a .dSYM beside the binary.',
    },
    {
        icon: Braces,
        title: 'Compiler introspection',
        copy: 'dump-ast exposes parsed source structure. AIF manifests provide a separate, diffable account of inferred memory placement for CI and analysis tools.',
    },
];

export default function AIReady() {
    return (
        <section className="mx-auto max-w-7xl px-6 py-28 md:py-36 max-md:py-16">
            <div className="max-w-4xl">
                <h2 className="text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
                    One toolchain, from source file to self-hosted project.
                </h2>
                <p className="mt-6 max-w-3xl text-base leading-7 text-zinc-400">
                    Prismio’s compiler, project model, native linkage, diagnostics, and memory
                    analysis form one development loop. The lexer, parser, import resolver,
                    semantic analyzer, AIF engine, and LLVM IR generator are themselves written in Prismio. The runtime
                    and the LLVM bridge are C.
                </p>
            </div>

            <div
                className="mt-14 max-md:mt-10 max-md:grid-cols-1 grid overflow-hidden rounded-2xl bg-[#0b0c10] ring-1 ring-white/[0.09] lg:grid-cols-12">
                <div className="border-b border-white/[0.07] p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r max-sm:p-5">
                    <div className="flex items-center gap-3 text-zinc-200">
                        <Workflow size={18} className="text-indigo-300"/>
                        <h3 className="font-semibold">Unified Manifest System</h3>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">
                        <code className="text-zinc-200">build.ums</code> declares project metadata,
                        executable and test targets, dependencies, native link inputs, and
                        named profiles, and project-defined commands. Prismio finds the nearest manifest and writes
                        profile-specific artifacts under <code className="text-zinc-200">.prismio/build/</code>.
                    </p>

                    <div className="mt-7 overflow-hidden rounded-xl bg-[#06070a] ring-1 ring-white/[0.08]">
                        <div
                            className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02] px-4 py-2.5">
                            <div className="flex items-center gap-2">
                                <FileCode2 size={13} className="text-indigo-400"/>
                                <span className="font-mono text-xs text-zinc-300">build.ums</span>
                            </div>
                            <span className="font-mono text-[10px] text-zinc-600">manifest</span>
                        </div>

                        <pre
                            className="max-sm:px-3.5 overflow-x-auto p-4 sm:p-5 font-mono text-[11px] leading-5 sm:text-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {UMS_LINES.map((line, i) => (
                                <div key={i} className="flex">
                                    <span
                                        className="mr-3 w-4 shrink-0 select-none text-right text-[11px] text-zinc-600">{i + 1}</span>
                                    <code className="whitespace-pre">{highlight(line)}</code>
                                </div>
                            ))}
                        </pre>
                    </div>
                </div>

                <div className="lg:col-span-7">
                    <div className="grid border-b border-white/[0.07] sm:grid-cols-2">
                        <article className="border-b border-white/[0.07] p-6 sm:border-b-0 sm:border-r sm:p-8 max-sm:p-5">
                            <div className="flex items-center gap-3 text-zinc-200">
                                <Binary size={18} className="text-emerald-300"/>
                                <h3 className="font-semibold">Self-hosted by design</h3>
                            </div>
                            <p className="mt-4 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">
                                A release seed builds the first local generation. Later generations
                                compile themselves, and the build checks that the compiler reproduces its own output.
                            </p>
                        </article>
                        <article className="p-6 sm:p-8 max-sm:p-5">
                            <div className="flex items-center gap-3 text-zinc-200">
                                <Link2 size={18} className="text-sky-300"/>
                                <h3 className="font-semibold">Direct C interoperability</h3>
                            </div>
                            <p className="mt-4 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">
                                Declare C functions with <code className="text-zinc-200">extern fn</code>.
                                Ownership contracts such as borrow, consume, produce, and alias keep
                                the foreign boundary visible to memory analysis.
                            </p>
                        </article>
                    </div>

                    <div className="p-6 sm:p-8 max-sm:p-5">
                        <h3 className="text-xl font-semibold tracking-[-0.02em] text-white">
                            Reliable interfaces for editors, CI, and coding agents.
                        </h3>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">
                            Tools consume structured compiler output instead of scraping terminal prose.
                        </p>

                        <div className="mt-6 divide-y divide-white/[0.07]">
                            {TOOLING.map(({icon: Icon, title, copy}) => (
                                <article key={title}
                                         className="grid gap-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[2.25rem_1fr] max-sm:grid-cols-[1.75rem_1fr] max-sm:gap-x-1 max-sm:gap-y-0">
                                    <Icon size={17} className="mt-0.5 text-indigo-300"/>
                                    <div>
                                        <h4 className="text-sm font-semibold text-zinc-200 max-md:text-base">{title}</h4>
                                        <p className="mt-1.5 text-sm leading-6 text-zinc-500 max-md:text-base max-md:leading-7 max-md:text-zinc-400">{copy}</p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
