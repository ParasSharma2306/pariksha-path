/** Small notes about this device only. They are not study data, so they are not in a backup. */
const PLACE = 'pariksha-device'
const read = () => {
  try {
    const x = JSON.parse(localStorage.getItem(PLACE))
    return typeof x === 'object' && x ? x : {}
  } catch {
    return {}
  }
}
export const note = (k) => read()[k]
export function setNote(k, v) {
  try {
    localStorage.setItem(PLACE, JSON.stringify({ ...read(), [k]: v }))
  } catch {
    /* Storage is blocked or full. The note is only a convenience. */
  }
}
