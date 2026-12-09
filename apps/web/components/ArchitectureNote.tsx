import React from 'react';
import {TriangleAlert} from 'lucide-react';

/** Where the published ratios were measured. Shown beside the benchmark claims on the landing page and the benchmark page. */
export default function ArchitectureNote({className = ''}: {className?: string}) {
    return (
        <aside
            aria-label="Architecture note"
            className={`flex gap-4 rounded-xl bg-amber-300/[0.06] px-5 py-4 ring-1 ring-amber-300/25 max-md:gap-3 max-md:px-4 ${className}`}
        >
            <TriangleAlert size={18} aria-hidden className="mt-0.5 shrink-0 text-amber-300"/>
            <p className="text-sm leading-6 text-zinc-300 max-md:text-base max-md:leading-7">
                <strong className="font-semibold text-amber-200">Architecture note:</strong>{' '}
                Prismio&rsquo;s runtime and codegen optimizations have been tuned and benchmarked primarily on ARM64
                (Apple Silicon) so far. While the compiler targets x86_64 natively, performance ratios against C++ and
                Rust on x86_64 Linux/Windows may differ from the published Apple Silicon suite until x86_64-specific
                tuning lands.
            </p>
        </aside>
    );
}
