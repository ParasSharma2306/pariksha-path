import './pick.css'

/** A button that opens the camera or the photo picker. The input itself stays reachable by keyboard. */
export function Pick({ label, hidden, main, camera, many, pdf, disabled, onPick }) {
  return (
    <label className={`pick${main ? ' main' : ''}`} data-off={disabled || undefined}>
      <span>
        {label}
        {hidden && <span className="sr"> {hidden}</span>}
      </span>
      <input
        type="file"
        accept={pdf ? 'image/*,application/pdf' : 'image/*'}
        {...(camera && { capture: 'environment' })}
        multiple={many}
        disabled={disabled}
        onChange={(e) => {
          const files = [...e.target.files]
          // So the same photo can be chosen again.
          e.target.value = ''
          if (files.length) onPick(files)
        }}
      />
    </label>
  )
}
