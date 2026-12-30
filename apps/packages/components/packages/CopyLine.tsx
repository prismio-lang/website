"use client";

import React, {useRef, useState} from "react";
import {Check, Copy} from "lucide-react";

// Strings, then the manifest's own words: the same colours as the build.ums panels.
const PARTS = /("[^"]*"|\bgit\b)/g;

/** One manifest line with a copy button. */
export default function CopyLine({line}: {line: string}) {
    const [copied, setCopied] = useState(false);
    const timer = useRef<number | undefined>(undefined);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(line);
        } catch {
            return; // clipboard blocked: do not claim it copied
        }
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 1600);
    };

    return (
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-[#0b0f0e] py-1 pl-4 pr-1">
            <code className="min-w-0 py-2 font-mono [overflow-wrap:anywhere] text-[13px] text-zinc-200">
                {line.split(PARTS).map((part, i) =>
                    i % 2 === 1
                        ? <span key={i} className={part === "git" ? "text-prismio" : "text-amber-200"}>{part}</span>
                        : part,
                )}
            </code>
            <button
                type="button"
                onClick={copy}
                aria-label={copied ? "Copied" : `Copy ${line}`}
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-[color,background-color,transform] duration-100 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prismio active:scale-[0.94]"
            >
                {copied ? <Check size={15} className="text-prismio"/> : <Copy size={15}/>}
            </button>
        </div>
    );
}
