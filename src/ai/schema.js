/** Short ways to write the few kinds of JSON Schema all three providers accept. Everything in an object is required. */
export const text = { type: 'string' }
export const whole = { type: 'integer' }
export const number = { type: 'number' }
export const yes = { type: 'boolean' }
export const oneOf = (...list) => ({ type: 'string', enum: list })
export const listOf = (items) => ({ type: 'array', items })
export const object = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

/** Reads JSON, also inside a code fence. Undefined if it is not JSON. */
export function parse(s) {
  try {
    return JSON.parse(s.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch {
    return undefined
  }
}

/** A copy of `x` with only what the schema names, or undefined if anything is missing or of the wrong kind. */
export function fit(schema, x) {
  switch (schema.type) {
    case 'object': {
      if (typeof x !== 'object' || x === null || Array.isArray(x)) return undefined
      const out = {}
      for (const [k, s] of Object.entries(schema.properties)) {
        const v = fit(s, x[k])
        if (v === undefined) return undefined
        out[k] = v
      }
      return out
    }
    case 'array': {
      if (!Array.isArray(x)) return undefined
      const out = x.map((v) => fit(schema.items, v))
      return out.includes(undefined) ? undefined : out
    }
    case 'string':
      return typeof x === 'string' && (!schema.enum || schema.enum.includes(x)) ? x : undefined
    case 'integer':
      return Number.isInteger(x) ? x : undefined
    case 'number':
      return Number.isFinite(x) ? x : undefined
    case 'boolean':
      return typeof x === 'boolean' ? x : undefined
  }
}
