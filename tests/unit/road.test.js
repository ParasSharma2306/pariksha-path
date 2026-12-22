import { expect, test, vi } from 'vitest'
import { FIELD_STEPS, shape, slide } from '../../src/ui/road-plan'

/** Which step of the road a mark is on. A texture shows mark `m` where step × repeat + offset = m. */
const markAt = (m, repeat, offset) => (m - offset) / repeat

test('lane paint and fields come towards you, in step with the trees', () => {
  const start = slide(0),
    now = slide(0.3),
    tree = -0.3
  expect(markAt(5, 1, now.paint) - markAt(5, 1, start.paint)).toBeCloseTo(tree)
  const r = 1 / FIELD_STEPS
  expect(markAt(2, r, now.fields) - markAt(2, r, start.fields)).toBeCloseTo(tree)
})
test('a smaller step is nearer, so lower in the picture', () => {
  vi.stubGlobal('innerHeight', 800)
  for (const [w, view] of [[360], [1100], [360, { H: 740 }], [1366, { H: 800, horizon: 0.59 }]]) {
    const { step } = shape(w, view)
    expect(step(4.7)).toBeGreaterThan(step(5))
  }
})
