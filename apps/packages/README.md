# Prismio Packages

<https://packages.prismio.org>: the official packages, and how to share a community library from GitHub.

The list comes from [`apps/packages-api`](../packages-api), a Worker over a D1 database. The page reads it in the
browser, so adding a release needs no redeploy.

Run `pnpm --filter packages dev` (port 3003). `.env.example` shows how to use a local index.
