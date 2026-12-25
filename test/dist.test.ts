import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'unbuild'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const rootDir = resolve(__dirname, '..')
const outDir = 'node_modules/.cache/dist-test'

// Run the published bundles in a plain Node process: vitest's own module
// loader would hide CJS/ESM interop problems.
function injectedTags(format: 'commonjs' | 'module', entry: string): string {
  const path = join(rootDir, outDir, entry)
  const load = format === 'module'
    ? `import { VitePluginRadar } from ${JSON.stringify(pathToFileURL(path).href)}`
    : `const { VitePluginRadar } = require(${JSON.stringify(path)})`
  const script = `
    ${load}
    const plugin = VitePluginRadar({ analytics: { id: 'G-XXX' } })
    plugin.configResolved({ command: 'build' })
    plugin.transformIndexHtml().then(tags => console.log(JSON.stringify(tags)))
  `
  return execFileSync(process.execPath, [`--input-type=${format}`, '-e', script], { encoding: 'utf8' })
}

describe('built package', () => {
  beforeAll(async () => {
    await build(rootDir, false, { outDir })
  }, 60_000)

  afterAll(() => {
    rmSync(join(rootDir, outDir), { recursive: true, force: true })
  })

  it('injects tags when loaded with require()', () => {
    expect(injectedTags('commonjs', 'index.cjs')).toContain('G-XXX')
  })

  it('injects tags when loaded with import', () => {
    expect(injectedTags('module', 'index.mjs')).toContain('G-XXX')
  })
})
