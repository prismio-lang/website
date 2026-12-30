# Prismio package index

<https://registry.prismio.org/v1/packages>: the official packages, served from a D1 database. It is read-only.

```bash
pnpm --filter packages-api db:migrate:local   # create the tables locally
pnpm --filter packages-api dev                # http://localhost:8787/v1/packages
```

First deployment:

```bash
cd apps/packages-api
pnpm exec wrangler d1 create prismio-packages   # put the printed database_id in wrangler.jsonc
pnpm run db:migrate
pnpm run deploy
```

Add a release with `wrangler d1 execute prismio-packages --remote --command "INSERT INTO ..."`; the columns are in
[`migrations/0001_index.sql`](migrations/0001_index.sql).
