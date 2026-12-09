import type {ReactNode} from "react";
import {pageMetadata} from "@/lib/seo";

export const metadata = pageMetadata({
    title: "Install Prismio — Native Systems Language Toolchain",
    description: "Install Prismio with one command on macOS and Linux, download an archive for macOS (Apple silicon), Linux or Windows (x64 and ARM64), or build the compiler from source.",
    path: "/install",
});

export default function InstallLayout({children}: Readonly<{children: ReactNode}>) {
    return children;
}
