# Ledgercore web console

Use Node.js 22.13+ or 24+ and pnpm 12.23.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm exec playwright install chromium
pnpm test
pnpm build
```

The repository README describes the local API and disposable PostgreSQL setup.
The development server proxies to the bank API at `http://127.0.0.1:8080`.
Set `VITE_API_TARGET` to use a local API on a different port.

With the API running, `pnpm generate:api` refreshes `src/api/schema.d.ts`
from Springdoc. Set `LEDGERCORE_OPENAPI_URL` to use a different API-docs URL.
`pnpm test:e2e` covers personal banking, enterprise roles, payroll, clearing,
reconciliation and accessibility using the bank and simulator.

This application was bootstrapped from [shadcn-admin at 0b401ca](https://github.com/satnaing/shadcn-admin/tree/0b401cae16ef309cf79a1fe1638f46c4778f06fa).
See [LICENSE](LICENSE) for the upstream MIT terms and copyright.
