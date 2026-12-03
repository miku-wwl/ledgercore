# LedgerCore web console

Use Node.js 22.13+ or 24+ and pnpm 12.23.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm format:check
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

Serve the `dist` directory from an HTTPS web server. On the same origin, route
`/api/` to the bank service and serve `index.html` for SPA routes such as
`/transfer` and `/operations`. Keep the secure session cookie setting enabled
when deploying over HTTPS. The frontend reads receipts, account history and
balances from the bank API.

An unverified transfer saved by an older frontend stays quarantined in its
original tab. Each session visit can review the authenticated account history
and acknowledge the unknown outcome before starting a separate transfer.
Current-version saved requests are scoped by customer and use their original
idempotency key during recovery.

This application was bootstrapped from [shadcn-admin at 0b401ca](https://github.com/satnaing/shadcn-admin/tree/0b401cae16ef309cf79a1fe1638f46c4778f06fa).
See [LICENSE](LICENSE) for the upstream MIT terms and copyright.
