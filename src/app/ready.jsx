import { lazy, useState } from 'react'

/**
 * A part of the app that loads when it is first needed, or earlier through `fetch`.
 * Once fetched it draws at once. React's own lazy() would still show "Loading" for a moment.
 */
export function ready(load) {
  let Part
  const fetch = () =>
    load().then((m) => {
      Part = m.default
      return m
    })
  const Wait = lazy(fetch)
  function Ready(props) {
    // Kept for as long as it is on screen, so nothing typed is lost when the load finishes.
    const [View] = useState(() => Part ?? Wait)
    return <View {...props} />
  }
  Ready.fetch = fetch
  return Ready
}
