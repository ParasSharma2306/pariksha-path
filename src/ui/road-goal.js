/** Where the stone at the end of a focus session stands, once a share of it (0 to 1) is done. */
export const goalSpot = (s, share) => {
  const y = s.step(0.7 + (1 - share) * 7.5),
    w = s.span(y) * 0.34
  return { x: s.mid(y) - s.span(y) * 0.545 - w * 0.75, y, w }
}
