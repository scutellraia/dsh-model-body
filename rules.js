const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
const unsafe = new Set(['__proto__', 'constructor', 'prototype'])
function check(value, depth = 0) {
  if (depth > 48) throw Error('JSON depth exceeds 48')
  if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Non-finite number')
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (unsafe.has(k)) throw Error('Unsafe JSON key')
      check(v, depth + 1)
    }
  }
}

export function parseBody(text) {
  const body = JSON.parse(text)
  if (!isObject(body)) throw Error('Expected a JSON object')
  check(body)
  return body
}

// Copy only modified branches. Never mutate SDK messages or share the rule's arrays.
export function mergeBody(original, patch) {
  if (!isObject(original)) throw Error('Unsupported model payload')
  const result = { ...original }
  for (const [key, value] of Object.entries(patch)) {
    if (unsafe.has(key)) throw Error('Unsafe JSON key')
    result[key] = isObject(value)
      ? mergeBody(isObject(result[key]) ? result[key] : {}, value)
      : Array.isArray(value) ? structuredClone(value) : value
  }
  return result
}

export function compile(rules) {
  const routes = new Map()
  for (const row of rules) {
    const p = row.provider?.trim(), m = row.model?.trim()
    if (!p || !m) throw Error('Missing provider/model')
    if (!routes.has(p)) routes.set(p, new Map())
    const models = routes.get(p)
    if (models.has(m)) throw Error('Duplicate provider/model')
    const body = parseBody(row.json)
    models.set(m, row.enabled === true && Object.keys(body).length ? body : null)
  }
  return (p, m) => routes.get(p)?.get(m) ?? null
}

export function withBody(snapshot, patch) {
  const sdk = snapshot.models
  // DSH 0.3.0-rc.1 uses getModel() during preparation and streamSimple() at dispatch.
  // Preserve the original receiver even if the SDK uses private fields or frozen objects.
  const models = {
    getModel: (...args) => sdk.getModel(...args),
    streamSimple(model, context, options = {}) {
      return sdk.streamSimple(model, context, {
        ...options,
        async onPayload(payload, ...rest) {
          const prev = await options.onPayload?.(payload, ...rest)
          return mergeBody(prev === undefined ? payload : prev, patch)
        },
      })
    },
  }
  return { ...snapshot, models }
}

// The pi-ai Host exposes no public body event. Decorate just the registered instance,
// never its class, all fetch calls, or the shared SDK object. The original dispatch
// remains responsible for auth, images, replay, retry, tools and streaming.
export function attach(adapter, lookup) {
  const name = 'streamWithSnapshot'
  const own = Object.getOwnPropertyDescriptor(adapter, name)
  const original = adapter[name]
  if (typeof original !== 'function' || typeof adapter.modelOf !== 'function' || typeof adapter.profileOf !== 'function') {
    throw Error('Incompatible DSH pi-ai adapter')
  }
  let active = true
  function dispatch(options, snapshot, ...rest) {
    const patch = active && lookup(options.provider, options.model)
    if (!patch) return original.call(this, options, snapshot, ...rest)
    if (typeof snapshot?.models?.getModel !== 'function' || typeof snapshot.models.streamSimple !== 'function') {
      throw Error('Model request parameters: incompatible pi-ai snapshot')
    }
    return original.call(this, options, withBody(snapshot, patch), ...rest)
  }
  Object.defineProperty(adapter, name, { configurable: true, writable: true, value: dispatch })
  return () => {
    active = false
    if (adapter[name] !== dispatch) return
    if (own) Object.defineProperty(adapter, name, own)
    else delete adapter[name]
  }
}
