import React from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {RELEASE_DATE_LONG} from '@/lib/release';

const CHANGES = [
    {
        title: 'Data that reads the way you think of it',
        copy: 'Nested structs, tuples and destructuring let: let Point { x, y } = p, and let (a, b) = t. Type aliases, field defaults and P { x: 5, ..p } cut the rest of the ceremony.',
    },
    {
        title: 'More memory mistakes caught',
        copy: 'Every index into a [T] is checked, a Slice cannot outlive what it views, drop takes only a name that owns its value, free consumes its block, and borrow fields hold what the caller owns. A --verify build stops many uses after free. Some gaps remain and are listed in the known issues; the release notes list what is breaking.',
    },
    {
        title: 'Functions as values, and the operators to match',
        copy: 'fn(A) -> R in fields and returns, named and default arguments, operators through impl Add, and @derive(Eq, Display, Copy, Ord).',
    },
    {
        title: 'Tests and escape hatches in the language',
        copy: '@test runs each function in its own process and @expect states the diagnostic a program must be refused with. @unchecked and unsafe { } drop the bounds check for one function or loop, and nowhere else.',
    },
    {
        title: 'Maps, sets and a reorganised library',
        copy: 'm[key] = value, upsert, modify and getOrInsert, set algebra on HashSet, lazy iterators, std.random and checked arithmetic. Imports follow the domain; breaking changes are in the release notes.',
    },
    {
        title: 'Profiles of your own',
        copy: 'build.ums names its own profiles, defaultProfile = release picks one, prismio fmt lays the manifest out, and a build skips a target whose inputs are unchanged.',
    },
];

export default function WhatsNew() {
    return (
        <section aria-labelledby="new-heading" className="mx-auto max-w-7xl px-6 pb-24 max-md:pb-16">
            <div className="grid gap-12 border-t border-white/[0.1] pt-20 lg:grid-cols-12 lg:gap-16 max-md:gap-6 max-md:pt-14">
                <div className="lg:col-span-4">
                    <p className="font-mono text-sm text-indigo-300">0.3.0 · {RELEASE_DATE_LONG}</p>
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
