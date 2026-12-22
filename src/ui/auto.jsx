/** You, seen from behind. Drawn in a 40 by 44 box standing on its bottom edge. */
export const Auto = () => (
  <>
    <ellipse cx="20" cy="43" rx="19" ry="2.500" fill="#000" opacity="0.3" />
    <path d="M4 33h6v10H4zM30 33h6v10h-6z" fill="#0c0f10" />
    <path d="M3 20h34v15q0 3-3 3H6q-3 0-3-3z" fill="#1f8a55" />
    <path d="M5 21V11Q5 2 20 2T35 11V21z" fill="#ffc20e" />
    <path d="M10 9.500h20V17H10z" fill="#1d2326" />
    <path d="M3 21h34v2H3z" fill="#0f5a36" />
    <path d="M14 28h12v5H14z" fill="#fff" />
    <path d="M5 26h5v4H5zM30 26h5v4h-5z" fill="#f04a3e" />
  </>
)
const Wheel = ({ x }) => (
  <g className="wheel">
    <circle cx={x} cy="24" r="4.500" fill="#15191b" />
    <circle cx={x} cy="24" r="1.900" fill="#c9d0cd" />
    <path d={`M${x - 4} 24h8`} stroke="#59615f" strokeWidth="0.900" />
  </g>
)
/** Seen from the side, driving to the right. */
export const AutoSide = ({ size = 36, className = '' }) => (
  <svg
    className={`side-auto ${className}`}
    width={size}
    height={(size * 29) / 40}
    viewBox="0 0 40 29"
    aria-hidden="true"
  >
    <path d="M4 15h27l5 4v5H5q-2 0-2-2z" fill="#1f8a55" />
    <path d="M5 16V6q0-4 4-4h15q3 0 5 3l5 11h-5L25 6.500H16V16z" fill="#ffc20e" />
    <path d="M17 7.500h7.500L29 16H17z" fill="#dff1f2" opacity="0.85" />
    <path d="M20 16v-5q0-2 1.800-2t1.800 2v5z" fill="#22272a" />
    <path d="M3 17.500h32v1.600H3z" fill="#0f5a36" />
    <path d="M35.500 18.500h2v2.500h-2z" fill="#fff3b0" />
    <path d="M2.500 18.500h1.500V21H2.500z" fill="#f04a3e" />
    <Wheel x={9} />
    <Wheel x={31} />
  </svg>
)
/** Seen from above, driving to the right. */
export const AutoTop = () => (
  <>
    <path d="M-7 -5.500h3v11h-3zM5 -1.500h5v3H5z" fill="#0c0f10" />
    <path d="M-9 -4.500Q-9 -5 -8 -5H3Q9 -4 10 0 9 4 3 5H-8Q-9 5 -9 4.500z" fill="#1f8a55" />
    <path d="M-8 -4H2.500Q5 -3 5 0T2.500 4H-8z" fill="#ffc20e" />
    <path d="M3 -3.400Q6 -2.500 6 0T3 3.400L4.600 0z" fill="#1d2326" />
    <path d="M-6 -4v8" stroke="#d99b00" strokeWidth="0.800" />
  </>
)
