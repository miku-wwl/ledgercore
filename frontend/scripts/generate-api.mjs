import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const source = process.env.LEDGERCORE_OPENAPI_URL ?? 'http://127.0.0.1:8080/v3/api-docs'
const input = new URL(source)
if (input.protocol !== 'http:' && input.protocol !== 'https:') throw new Error('Use an HTTP(S) OpenAPI URL.')
const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.resolve('openapi-typescript')))
const result = spawnSync(process.execPath, [cli, input.href, '-o', 'src/api/schema.d.ts'], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
