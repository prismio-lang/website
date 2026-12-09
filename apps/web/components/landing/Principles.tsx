import React from 'react';

const LANGUAGE_FEATURES = [
    {
        title: 'Modern types, specialized at compile time',
        copy: 'Structs, enums, pattern matching, closures, traits and bounded generics, specialized for the programs that use them.',
    },
    {
        title: 'Async and ownership-aware concurrency',
        copy: 'async/await, scoped tasks and typed channels. A task is a native thread, and there are no mutexes yet.',
    },
    {
        title: 'Layout control for hot loops',
        copy: 'Flat values live inline in Vec<T>, Slice<T> gives bounded views, and Int<N> is exactly N bits.',
    },
    {
        title: 'Down to the metal',
        copy: 'A freestanding build links no C library, so a kernel can be written in Prismio. std.sys reaches the OS directly.',
    },
    {
        title: 'A small, explicit standard library',
        copy: 'Strings, vectors, maps, sets, files, processes and JSON are ordinary std.* modules, with no prelude.',
    },
];

export default function Principles() {
    return (
        <section aria-labelledby="language-heading" className="mx-auto max-w-7xl px-6 py-24 max-md:py-16">
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16 max-md:gap-10">
                <div className="lg:col-span-4">
                    <h2 id="language-heading" className="text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
                        High-level expression.
                        <span className="block text-sky-300">
                            Systems-level control.
                        </span>
                    </h2>
                    <p className="mt-6 max-w-md text-base leading-7 text-zinc-400">
                        Native code, visible mutability, direct foreign calls, and layout you can direct.
                    </p>
                </div>

                <div className="divide-y divide-white/[0.1] lg:col-span-8 lg:pt-3">
                    {LANGUAGE_FEATURES.map(({title, copy}) => (
                        <article key={title} className="py-6 first:pt-0 last:pb-0">
                            <h3 className="text-xl font-semibold tracking-[-0.02em] text-white">{title}</h3>
                            <p className="mt-2 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base max-md:text-base">{copy}</p>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
