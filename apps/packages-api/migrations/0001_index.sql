-- The index of official Prismio packages. The Worker only reads it; the team writes with `wrangler d1 execute`
-- or the Cloudflare dashboard.

CREATE TABLE packages (
    name           TEXT PRIMARY KEY CHECK (name GLOB '[a-z]*' AND name NOT GLOB '*[^a-z0-9-]*' AND length(name) <= 64),
    description    TEXT NOT NULL,
    repository_url TEXT NOT NULL CHECK (repository_url LIKE 'https://%'),
    created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE package_versions (
    package      TEXT NOT NULL REFERENCES packages (name),
    version      TEXT NOT NULL,
    download_url TEXT NOT NULL CHECK (download_url LIKE 'https://%'),
    sha256       TEXT NOT NULL CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
    min_prismio  TEXT NOT NULL,
    released_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (package, version)
) STRICT;
