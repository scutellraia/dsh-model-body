import { createRequire } from 'node:module'
import { dirname, join, isAbsolute } from 'node:path'
import { attach, compile } from './rules.js'

// Use the host's schema implementation, not a second copy installed in the profile.
function hostSchema() {
  const desktop = join(dirname(process.execPath), 'resources', 'app.asar', 'dsh', 'package.json')
  for (const anchor of [desktop, process.argv[1], import.meta.url]) {
    if (!anchor || !(isAbsolute(anchor) || anchor.startsWith('file:'))) continue
    const host = createRequire(anchor)
    let file
    try { file = host.resolve('@deepseek-ai/schemastery') } catch { continue }
    const schema = host(file)
    if (typeof schema.object === 'function') return schema
    if (typeof schema.default?.object === 'function') return schema.default
  }
  throw Error('Cannot resolve the DSH Host schema package')
}
const z = hostSchema()
export const name = 'model-body'
export const inject = ['llm']
export const Config = z.object({
  rules: z.array(z.object({
    provider: z.string().required(), model: z.string().required(),
    enabled: z.boolean().default(false), json: z.string().required(),
  })).default([]).volatile(),
})

export function apply(ctx, config) {
  const registry = ctx.llm.adapters
  if (!registry || typeof registry.get !== 'function') throw Error('Model request parameters: unsupported DSH registry')
  let last, lookup = () => null
  function find(p, m) {
    const rules = config.rules.get()
    if (last !== rules) {
      last = rules
      try { lookup = compile(rules) }
      catch {
        lookup = () => null
        ctx.logger.warn('Model request parameters: invalid rules. No overrides applied; check plugin settings.')
      }
    }
    return lookup(p, m)
  }
  const mounted = new Map()
  function reconcile() {
    const live = new Set()
    for (const { id } of ctx.llm.listProviders()) {
      const adapter = registry.get(id)?.adapter
      if (!adapter || typeof adapter.streamWithSnapshot !== 'function' || typeof adapter.profileOf !== 'function') continue
      live.add(adapter)
      if (!mounted.has(adapter)) mounted.set(adapter, attach(adapter, find))
    }
    for (const [a, dispose] of mounted) if (!live.has(a)) { dispose(); mounted.delete(a) }
    if (!live.size && ctx.llm.listConfigurableProviders().some(p => p.settingsNs === 'llm-pi-ai' && registry.has(p.provider))) {
      throw Error('Model request parameters: active pi-ai dispatch method not found')
    }
  }
  ctx.effect(() => () => { for (const dispose of mounted.values()) dispose(); mounted.clear() })
  ctx.on('llm/adapters-updated', reconcile)
  reconcile()
  ctx.inject(['settings'], child => { child.effect(() => child.settings.configure({ auto: false }, ctx.fiber)) })
}
