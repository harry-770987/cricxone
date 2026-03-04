// src/pages/LeaderboardPage.jsx
import { useState, useEffect } from 'react'
import { ref, onValue, off } from 'firebase/database'
import { db } from '../firebase/config.js'
import { Spinner, Empty } from '../components/ui/index.jsx'

export default function LeaderboardPage() {
  const [teams, setTeams] = useState([])
  const [tab, setTab] = useState('Hits')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const r = ref(db, 'teams')
    const unsub = onValue(r, snap => {
      const data = snap.val() || {}
      setTeams(Object.entries(data).map(([id, v]) => ({ ...v, id })))
      setLoading(false)
    })
    return () => off(r, 'value', unsub)
  }, [])

  const sorted = [...teams].sort((a, b) =>
    tab === 'Hits'
      ? (b.hits || 0) - (a.hits || 0)
      : (b.misses || 0) - (a.misses || 0)
  )

  const getValue = (team) => tab === 'Hits' ? (team.hits || 0) : (team.misses || 0)

  const [first, second, third, ...rest] = sorted

  const PlatformBlock = ({ height, color, label }) => (
    <div style={{
      height, width: 80,
      background: color,
      borderRadius: '8px 8px 0 0',
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'center',
      paddingTop: 8,
      opacity: 0.25,
    }}>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 18, color: '#fff', opacity: 4 }}>
        {label}
      </span>
    </div>
  )

  const TeamLogo = ({ url, name, size }) => (
    url
      ? <img src={url} alt={name} style={{ width: size, height: size, objectFit: 'contain', borderRadius: '50%' }} onError={e => e.target.style.display='none'} />
      : <div style={{ width: size, height: size, borderRadius: '50%', background: 'var(--surface2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.36, fontWeight: 700, color: '#fff' }}>
          {(name || '?')[0]}
        </div>
  )

  if (loading) return (
    <>
      <div className="header"><div className="header-logo">Leaderboard 🏆</div></div>
      <div className="tabs">
        <div className="tab active">🏏 Hits</div>
        <div className="tab">❌ Miss</div>
      </div>
      <Spinner />
    </>
  )

  return (
    <>
      <div className="header">
        {/* Mobile: bigger logo, Desktop: smaller */}
        <img
          src="/cricxone.png"
          alt="CricApp"
          className="header-logo-img"
          style={{ objectFit: 'contain' }}
        />
      </div>

      <div className="tabs">
        <div className={`tab ${tab === 'Hits' ? 'active' : ''}`} onClick={() => setTab('Hits')}>
          🏏 Hits
        </div>
        <div className={`tab ${tab === 'Miss' ? 'active' : ''}`} onClick={() => setTab('Miss')}>
          ❌ Miss
        </div>
      </div>

      <div className="page">
        {sorted.length === 0 ? (
          <Empty icon="🏆" text="No team data yet" />
        ) : (
          <>
            {/* Podium */}
            {sorted.length >= 3 && (
              <div className="lb-podium">
                {/* 2nd place */}
                <div className="lb-place" style={{ marginBottom: 0 }}>
                  <TeamLogo url={second?.logoUrl} name={second?.name} size={50} />
                  <div className="lb-place-name">{second?.name}</div>
                  <div className="lb-place-count">{getValue(second)}</div>
                  <PlatformBlock height={50} color="var(--text-muted)" label="2" />
                </div>

                {/* 1st place */}
                <div className="lb-place">
                  <div style={{ fontSize: 22, marginBottom: 2 }}>👑</div>
                  <TeamLogo url={first?.logoUrl} name={first?.name} size={62} />
                  <div className="lb-place-name" style={{ fontWeight: 800 }}>{first?.name}</div>
                  <div className="lb-place-count" style={{ fontSize: 22 }}>{getValue(first)}</div>
                  <PlatformBlock height={72} color="var(--gold)" label="1" />
                </div>

                {/* 3rd place */}
                <div className="lb-place">
                  <TeamLogo url={third?.logoUrl} name={third?.name} size={44} />
                  <div className="lb-place-name">{third?.name}</div>
                  <div className="lb-place-count">{getValue(third)}</div>
                  <PlatformBlock height={36} color="#cd7f32" label="3" />
                </div>
              </div>
            )}

            {/* Rest */}
            {(sorted.length >= 3 ? rest : sorted).map((team, i) => (
              <div key={team.id} className="lb-row">
                <div className="lb-rank">{sorted.length >= 3 ? i + 4 : i + 1}</div>
                <TeamLogo url={team.logoUrl} name={team.name} size={38} />
                <div className="lb-team-name">{team.name}</div>
                <div className="lb-team-count">{getValue(team)}</div>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  )
}
