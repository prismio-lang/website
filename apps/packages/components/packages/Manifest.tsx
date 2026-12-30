import React from "react";

export type Token = [text: string, kind?: "word" | "string" | "note"];

const TONE = {word: "text-prismio", string: "text-amber-200", note: "text-zinc-400"} as const;

/** A build.ums excerpt, the one dark surface on a light page. */
export default function Manifest({title, lines}: { title: string; lines: Token[][] }) {
    return (
        <figure className="min-w-0 overflow-hidden rounded-2xl bg-[#0b0f0e] shadow-[0_28px_56px_-28px_rgba(4,47,38,0.55)]">
            <figcaption className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3 text-xs text-zinc-400">
                <span className="font-mono text-zinc-200">build.ums</span>
                <span>{title}</span>
            </figcaption>
            <pre tabIndex={0} className="overflow-x-auto px-5 py-5 font-mono text-[13px] leading-7 text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-prismio">
                <code>
                    {lines.map((line, i) => (
                        <React.Fragment key={i}>
                            {line.map(([text, kind], j) => <span key={j} className={kind && TONE[kind]}>{text}</span>)}
                            {"\n"}
                        </React.Fragment>
                    ))}
                </code>
            </pre>
        </figure>
    );
}
