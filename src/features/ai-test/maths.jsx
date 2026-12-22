const GREEK = Object.fromEntries(
  'alpha:α beta:β gamma:γ delta:δ epsilon:ε theta:θ lambda:λ mu:μ nu:ν pi:π rho:ρ sigma:σ tau:τ phi:φ omega:ω Delta:Δ Sigma:Σ Omega:Ω Phi:Φ times:× div:÷ pm:± cdot:· leq:≤ le:≤ geq:≥ ge:≥ neq:≠ ne:≠ approx:≈ infty:∞ degree:° circ:° angle:∠ triangle:△ perp:⊥ parallel:∥ rightarrow:→ to:→ therefore:∴ because:∵ in:∈ cup:∪ cap:∩'
    .split(' ')
    .map((x) => x.split(':')),
)
/** The models are asked for plain maths. This tidies the LaTeX they sometimes write anyway. */
const untex = (s) =>
  s
    .replace(/\\[()[\]]/g, '')
    // Only a pair around maths. "$5 and $6" is money.
    .replace(/\$\$?([^$\n]{1,200})\$\$?/g, (m, x) => (/[\\^_=]/.test(x) ? x : m))
    .replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a, b) => `${wrap(a)}/${wrap(b)}`)
    .replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
    .replace(/\\(?:text|mathrm|mathbf)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\(?:left|right)(?=[()[\]|])/g, '')
    .replace(/\\([A-Za-z]+)/g, (m, w) => GREEK[w] ?? m)
const wrap = (s) => (/^[\w.]+$/.test(s) ? s : `(${s})`)

/**
 * Splits text into plain pieces and raised or lowered ones: x^2, 10^(-3), x^{n+1}, H_2O, x_1, a_{n-1}.
 * An underscore inside a name such as total_marks is left alone.
 */
export function pieces(text) {
  const s = untex(text).replace(/\bsqrt\s*\(/g, '√('),
    out = [],
    re =
      /\^(?:\{([^{}]{1,24})\}|\(([^()]{1,24})\)|([-−+]?\w{1,3}|°))|(?<=(?:^|[^A-Za-z])[a-z]|[A-Z][a-z]?|\))_(?:\{([^{}]{1,24})\}|(\d{1,3}|[a-z](?![A-Za-z])))/g
  let at = 0
  for (const m of s.matchAll(re)) {
    if (m.index > at) out.push(['', s.slice(at, m.index)])
    const up = m[1] ?? m[2] ?? m[3]
    out.push(up !== undefined ? ['sup', up] : ['sub', m[4] ?? m[5]])
    at = m.index + m[0].length
  }
  if (at < s.length) out.push(['', s.slice(at)])
  return out
}
/** Text from a model or a student. It is always React text, never HTML. In code, ^ and _ mean something else. */
export const Maths = ({ children, code }) =>
  code
    ? children
    : pieces(String(children ?? '')).map(([tag, x], i) =>
        tag === 'sup' ? <sup key={i}>{x}</sup> : tag === 'sub' ? <sub key={i}>{x}</sub> : x,
      )
