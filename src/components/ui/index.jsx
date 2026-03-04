// src/components/ui/Avatar.jsx
import { useState } from 'react'
import { getTeamColor } from '../../utils/constants'

export function Avatar({ name = '?', src, size = 30, team }) {
  const [err, setErr] = useState(false)
  const bg = getTeamColor(team)
  const initial = (name || '?')[0].toUpperCase()

  if (src && !err) {
    return (
      <img
        src={src}
        alt={name}
        className="avatar"
        style={{ width: size, height: size }}
        onError={() => setErr(true)}
      />
    )
  }

  return (
    <div
      className="avatar"
      style={{ width: size, height: size, background: bg, fontSize: size * 0.38 }}
    >
      {initial}
    </div>
  )
}

// src/components/ui/TeamBadge.jsx
export function TeamBadge({ team }) {
  if (!team || team === 'No Team') return null
  return (
    <span className="team-badge" style={{ background: getTeamColor(team) }}>
      {team}
    </span>
  )
}

// src/components/ui/Spinner.jsx
export function Spinner() {
  return <div className="loading"><div className="spinner" /></div>
}

// src/components/ui/Empty.jsx
export function Empty({ icon = '📭', text = 'Nothing here yet' }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div className="empty-text">{text}</div>
    </div>
  )
}
