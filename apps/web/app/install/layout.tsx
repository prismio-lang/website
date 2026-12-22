import type {ReactNode} from "react";
import {pageMetadata} from "@/lib/seo";

export const metadata = pageMetadata({
    title: "Install Prismio — Native Systems Language Toolchain",
    description: "Install Prismio with one command on macOS and Linux, download an archive for Windows, macOS or Linux, or build the compiler from source.",
    path: "/install",
});

export default function InstallLayout({children}: Readonly<{children: ReactNode}>) {
    return children;
}
