/** What to tap on a screen, in words, for the hint. */
export function targetOf(step) {
  for (const b of [...(step.dialog?.blocks ?? []), ...(step.dialog ? [] : (step.blocks ?? []))]) {
    if (!b.go) continue
    if (b.key) return 'Copy'
    if (b.bin) return 'the bin'
    return b.btn ?? b.switch ?? b.go.join(' or ')
  }
  return null
}
