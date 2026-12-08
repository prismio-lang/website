import React from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';

const CHANGES = [
    {
        title: 'Data that reads the way you think of it',
        copy: 'Nested structs, tuples and destructuring let: let Point { x, y } = p, and let (a, b) = t.',
    },
    {
        title: 'Less boilerplate around failure',
        copy: 'if and match give values, ? returns early on an error, and if let, while let and let ... else take a value where you test for it.',
    },
    {
        title: 'A larger match',
        copy: 'Guards, range and string patterns, patterns inside a variant, and no parentheses around the value.',
    },
    {
        title: 'Maps and sets around owned values',
        copy: 'm[key] = value, upsert, modify and getOrInsert, and set algebra on HashSet.',
    },
    {
        title: 'Profiles of your own',
        copy: 'build.ums names its own profiles, defaultProfile = release picks one, and prismio fmt lays the manifest out.',
    },
    {
        title: 'A reorganised standard library',
        copy: 'Imports follow the domain, with lazy iterators, std.random and checked arithmetic. Breaking changes are listed in the release notes.',
    },
];

export default function WhatsNew() {
    return (
        <section aria-labelledby="new-heading" className="mx-auto max-w-7xl px-6 pb-24 max-md:pb-16">
            <div className="grid gap-12 border-t border-white/[0.1] pt-20 lg:grid-cols-12 lg:gap-16 max-md:gap-6 max-md:pt-14">
                <div className="lg:col-span-4">
                    <p className="font-mono text-sm text-indigo-300">0.3.0 · 10 December 2026</p>
                    <h2 id="new-heading" className="mt-4 text-4xl font-semibold tracking-[-0.035em] text-white md:text-5xl">
                        What’s new in 0.3.
                    </h2>
                    <p className="mt-6 text-base leading-7 text-zinc-300">
                        Everyday code gets shorter, and the maps, sets and project files you use daily grow up.
                    </p>
                    <Link
                        href="/releases/0.3.0"
                        className="mt-8 max-md:mt-3 max-md:min-h-11 max-md:text-base inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 transition-colors hover:text-indigo-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                        Read the release notes
                        <ArrowRight size={15} />
                    </Link>
                </div>

                <ul className="grid divide-y divide-white/[0.1] sm:grid-cols-2 sm:divide-y-0 lg:col-span-8">
                    {CHANGES.map((item, i) => (
                        <li
                            key={item.title}
                            className={`py-6 sm:border-t sm:border-white/[0.1] sm:py-7 ${
                                i % 2 === 0 ? 'sm:pr-8' : 'sm:border-l sm:pl-8'
                            } ${i < 2 ? 'sm:border-t-0 sm:pt-0' : ''}`}
                        >
                            <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                            <p className="mt-2 text-sm leading-6 text-zinc-400 max-md:text-base max-md:leading-7">{item.copy}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
