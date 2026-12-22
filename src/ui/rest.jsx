import { Auto } from './auto'

/** Nothing to do here yet: parked under a tree. */
export const Rest = ({ children }) => (
  <div className="rest">
    <svg viewBox="0 0 150 84" width="150" height="84" aria-hidden="true">
      <circle cx="112" cy="26" r="11" className="rest-sun" />
      <path className="far" d="M0 62q24-20 48-8t44-10 58 14v14H0z" />
      <path d="M0 66q75-9 150 0v18H0z" fill="var(--ground)" />
      <g className="rest-tree">
        <path d="M38 74V48" stroke="#6a4d32" strokeWidth="5" />
        <path
          d="M38 54Q14 54 15 36 16 24 28 22 31 8 45 11 60 13 59 27 69 33 63 45 57 55 46 53z"
          fill="color-mix(in srgb, var(--ground) 68%, #7fc85a)"
        />
      </g>
      <g transform="translate(64 38) scale(0.920)">
        <Auto />
      </g>
    </svg>
    <p>{children}</p>
  </div>
)
