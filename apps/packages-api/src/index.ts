/**
 * GET /v1/packages: every official package with its releases, newest first. Public and read-only, so there is
 * no sign-in and nothing here writes. Installed compilers depend on this shape: add fields, do not change them.
 */
interface Env {
    DB: D1Database;
}

interface PackageRow {
    name: string;
    description: string;
    repository_url: string;
}

interface VersionRow {
    package: string;
    version: string;
    download_url: string;
    sha256: string;
    min_prismio: string;
    released_at: string;
}

function json(body: unknown, status = 200, cache = "no-store"): Response {
    return Response.json(body, {
        status,
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": cache,
            "X-Content-Type-Options": "nosniff",
        },
    });
}

export default {
    async fetch(request, env): Promise<Response> {
        if (request.method !== "GET" && request.method !== "HEAD") return json({error: "Method not allowed"}, 405);
        if (new URL(request.url).pathname !== "/v1/packages") return json({error: "Not found"}, 404);

        const [packages, versions] = await env.DB.batch<PackageRow | VersionRow>([
            env.DB.prepare("SELECT name, description, repository_url FROM packages ORDER BY name"),
            env.DB.prepare(
                "SELECT package, version, download_url, sha256, min_prismio, released_at FROM package_versions " +
                    "ORDER BY released_at DESC, rowid DESC",
            ),
        ]);

        const releases = versions.results as VersionRow[];
        return json(
            {
                packages: (packages.results as PackageRow[]).map((pkg) => ({
                    ...pkg,
                    versions: releases
                        .filter((release) => release.package === pkg.name)
                        .map(({version, download_url, sha256, min_prismio, released_at}) => ({
                            version, download_url, sha256, min_prismio, released_at,
                        })),
                })),
            },
            200,
            "public, max-age=60",
        );
    },
} satisfies ExportedHandler<Env>;
