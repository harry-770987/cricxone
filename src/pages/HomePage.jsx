// src/pages/HomePage.jsx
import { useState, useEffect } from 'react'
import { collection, getDocs, query, orderBy } from 'firebase/firestore'
import { ref, onValue, off,get } from 'firebase/database'
import { firestore, db } from '../firebase/config.js'
import { Spinner, Empty } from '../components/ui/index.jsx'
import { formatTime } from '../utils/constants.js'

/* ─── CricShots Tab ─── */
function CricShotsTab() {
  const [videos, setVideos] = useState([])
  const [news, setNews] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedNews, setSelectedNews] = useState(null)

  useEffect(() => {
    const load = async () => {
      try {
        const [vSnap, nSnap] = await Promise.all([
          getDocs(query(collection(firestore, 'videos'), orderBy('timestamp', 'desc'))),
          getDocs(query(collection(firestore, 'NewsPosts'), orderBy('timestamp', 'desc'))),
        ])
        setVideos(vSnap.docs.map(d => ({ id: d.id, ...d.data() })))
        setNews(nSnap.docs.map(d => ({ id: d.id, ...d.data() })))
      } catch (e) {
        console.error('Firestore error:', e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) return <Spinner />

  return (
    <div>
      {/* Videos */}
      <div className="section-header">
        <div className="section-title">🎬 CricShots</div>
      </div>

      {videos.length > 0 ? (
        <div className="video-row">
          {videos.map(v => (
            <div key={v.id} className="video-card" onClick={() => window.open(v.videoUrl, '_blank')}>
              <div className="video-thumb-wrap">
                {v.thumbnailUrl
                  ? <img src={v.thumbnailUrl} className="video-thumb" alt={v.title} loading="lazy" />
                  : <div className="video-thumb" style={{ background: '#1a1a1a' }} />
                }
                <div className="video-play-btn">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="#fff">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>
              <div className="video-title">{v.title || 'CricShot'}</div>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon="🎬" text="No videos yet" />
      )}

      {/* News */}
      <div className="section-header" style={{ marginTop: 6 }}>
        <div className="section-title">📰 Latest News</div>
      </div>

      <div className="news-grid">
        {news.map(n => (
          <div key={n.id} className="news-card" onClick={() => setSelectedNews(n)}>
            {n.imageUrl && (
              <img src={n.imageUrl} className="news-img" alt={n.title} loading="lazy" />
            )}
            <div className="news-body">
              <div className="news-title">{n.title}</div>
              <div className="news-meta">
                {n.timestamp
                  ? new Date(n.timestamp?.seconds ? n.timestamp.seconds * 1000 : n.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : ''
                }
                {n.views !== undefined ? ` · ${n.views} views` : ''}
              </div>
            </div>
          </div>
        ))}
      </div>

      {news.length === 0 && <Empty icon="📰" text="No news yet" />}

      {/* News detail modal */}
      {selectedNews && (
        <div className="modal-overlay" onClick={() => setSelectedNews(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxHeight: '85vh' }}>
            <div className="modal-handle" />
            {selectedNews.imageUrl && (
              <img src={selectedNews.imageUrl} className="img-preview" alt={selectedNews.title} />
            )}
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>{selectedNews.title}</div>
            <div style={{ fontSize: 12.5, color: '#ccc', lineHeight: 1.65 }}>{selectedNews.newsContent}</div>
            <button className="modal-btn confirm" style={{ marginTop: 16, width: '100%' }} onClick={() => setSelectedNews(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function LiveTab() {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const configRef = ref(db, 'apiConfig')
    get(configRef)
      .then(snapshot => {
        if (!snapshot.exists()) {
          setError('apiConfig not found')
          setLoading(false)
          return
        }

        const config = snapshot.val()
        console.log('config:', config)

        const { authToken, liveMatchesEndpoint, baseUrl } = config

        if (!authToken || !liveMatchesEndpoint || !baseUrl) {
          setError(`Missing fields — got: ${Object.keys(config).join(', ')}`)
          setLoading(false)
          return
        }

        // Safely combine baseUrl + endpoint
        const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
        const endpoint = liveMatchesEndpoint.startsWith('/') ? liveMatchesEndpoint.slice(1) : liveMatchesEndpoint
        const fullUrl = `${base}${endpoint}?api_token=${authToken}&include=localteam,visitorteam,league,runs,stage`

        console.log('fullUrl:', fullUrl)

        const proxiedUrl = `https://corsproxy.io/?${encodeURIComponent(fullUrl)}`

        fetch(proxiedUrl)
          .then(res => res.json())
          .then(json => {
            console.log('API response:', json)
            const rawMatches = json?.data ?? []
            setMatches(rawMatches)
            setLoading(false)
          })
          .catch(err => {
            setError('Failed to fetch matches: ' + err.message)
            setLoading(false)
          })
      })
      .catch(err => {
        setError('Firebase error: ' + err.message)
        setLoading(false)
      })
  }, [])

  if (loading) return <Spinner />
  if (error) return <Empty icon="⚠️" text={error} />
  if (matches.length === 0) return <Empty icon="🏏" text="No live matches right now" />

  return (
    <div>
      {matches.map((m, i) => {
        const isLive = m.live || m.status?.toLowerCase().includes('innings')

        const team1Id = m.localteam?.id
        const team2Id = m.visitorteam?.id
        const runs = m.runs?.data ?? m.runs ?? []

        let team1Score = null, team2Score = null, currentOvers = null
        runs.forEach(score => {
          if (score.team_id === team1Id) {
            team1Score = `${score.score}/${score.wickets}`
            currentOvers = score.overs
          }
          if (score.team_id === team2Id) {
            team2Score = `${score.score}/${score.wickets}`
          }
        })

        const matchLabel = m.round
          ? `Match ${m.round}`
          : m.stage?.name ? `Match ${m.stage.name}` : 'Match ?'

        return (
          <div key={m.id ?? i} className="match-card">

            {/* League row */}
            <div className="flex items-center gap-2 mb-3">
              {m.league?.image_path && (
                <img src={m.league.image_path} className="w-5 h-5 rounded-full object-cover" alt="" />
              )}
              <span className="text-xs text-gray-500 flex-1">{m.league?.name ?? 'Unknown League'}</span>
              <span className="text-xs text-gray-400">{matchLabel}</span>
            </div>

            {/* Teams + Scores */}
            <div className="match-teams">

              {/* Team 1 */}
              <div className="match-team">
                {m.localteam?.image_path
                  ? <img src={m.localteam.image_path} className="match-team-logo" alt={m.localteam?.code} />
                  : <div className="match-team-logo" style={{ background: '#222' }} />
                }
                <div className="match-team-name">
                  {m.localteam?.name ?? m.localteam?.code ?? 'Team 1'}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{team1Score ?? '—'}</div>
              </div>

              {/* Center */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <span style={{
                  fontSize: 10, fontWeight: 700,
                  color: isLive ? '#22c55e' : '#ef4444',
                  background: isLive ? '#dcfce7' : '#fee2e2',
                  padding: '2px 8px', borderRadius: 6
                }}>
                  {isLive ? '🔴 LIVE' : 'Completed'}
                </span>
                {currentOvers !== null && (
                  <span style={{ fontSize: 10, color: '#9ca3af' }}>{currentOvers} Ov</span>
                )}
                <div className="match-vs">VS</div>
              </div>

              {/* Team 2 */}
              <div className="match-team">
                {m.visitorteam?.image_path
                  ? <img src={m.visitorteam.image_path} className="match-team-logo" alt={m.visitorteam?.code} />
                  : <div className="match-team-logo" style={{ background: '#222' }} />
                }
                <div className="match-team-name">
                  {m.visitorteam?.name ?? m.visitorteam?.code ?? 'Team 2'}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{team2Score ?? '—'}</div>
              </div>
            </div>

            {/* Status note */}
            {m.note && (
              <div className="match-meta" style={{ textAlign: 'center', marginTop: 6 }}>
                {m.note}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
function UpcomingTab() {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const configRef = ref(db, 'apiConfigUpcoming')  // ← same node as FirebaseConfigUpcoming
    get(configRef)
      .then(snapshot => {
        if (!snapshot.exists()) {
          setError('apiConfigUpcoming not found')
          setLoading(false)
          return
        }

        const config = snapshot.val()
        console.log('upcoming config:', config)

        const { authToken, baseUrl, upcomingMatchesEndpoint } = config

        if (!authToken || !baseUrl || !upcomingMatchesEndpoint) {
          setError(`Missing fields — got: ${Object.keys(config).join(', ')}`)
          setLoading(false)
          return
        }

        // Same URL building logic as LiveTab
        const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
        const endpoint = upcomingMatchesEndpoint.startsWith('/')
          ? upcomingMatchesEndpoint.slice(1)
          : upcomingMatchesEndpoint
        const fullUrl = `${base}${endpoint}?api_token=${authToken}&include=localteam,visitorteam`

        console.log('upcoming fullUrl:', fullUrl)

        const proxiedUrl = `https://corsproxy.io/?${encodeURIComponent(fullUrl)}`

        fetch(proxiedUrl)
          .then(res => res.json())
          .then(json => {
            console.log('upcoming API response:', json)
            const rawMatches = json?.data ?? []
            setMatches(rawMatches)
            setLoading(false)
          })
          .catch(err => {
            setError('Failed to fetch upcoming matches: ' + err.message)
            setLoading(false)
          })
      })
      .catch(err => {
        setError('Firebase error: ' + err.message)
        setLoading(false)
      })
  }, [])

  if (loading) return <Spinner />
  if (error) return <Empty icon="⚠️" text={error} />
  if (matches.length === 0) return <Empty icon="📅" text="No upcoming matches scheduled" />

  return (
    <div>
      {matches.map((m, i) => {
        // Mirror Android: matchNumber = round
        const matchLabel = m.round ? `Match ${m.round}` : 'Match ?'

        // Format starting_at — same field from MatchData.starting_at
        const matchTime = m.starting_at
          ? new Date(m.starting_at).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
          })
          : null

        return (
          <div key={m.id ?? i} className="match-card">

            {/* Match type + round row */}
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs text-gray-500 flex-1">
                {m.type ?? 'Cricket'}
              </span>
              <span className="text-xs text-gray-400">{matchLabel}</span>
            </div>

            {/* Teams row */}
            <div className="match-teams">

              {/* Local Team */}
              <div className="match-team">
                {m.localteam?.image_path
                  ? <img src={m.localteam.image_path} className="match-team-logo" alt={m.localteam?.code} />
                  : <div className="match-team-logo" style={{ background: '#222' }} />
                }
                <div className="match-team-name">
                  {m.localteam?.name ?? m.localteam?.code ?? 'Team 1'}
                </div>
              </div>

              {/* Center */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div className="match-vs">VS</div>
                <div style={{
                  fontSize: 10, fontWeight: 700,
                  color: 'var(--accent)',
                  background: 'var(--accent-dim)',
                  padding: '2px 8px', borderRadius: 6
                }}>
                  UPCOMING
                </div>
                {matchTime && (
                  <span style={{ fontSize: 9, color: '#9ca3af', textAlign: 'center' }}>
                    {matchTime}
                  </span>
                )}
              </div>

              {/* Visitor Team */}
              <div className="match-team">
                {m.visitorteam?.image_path
                  ? <img src={m.visitorteam.image_path} className="match-team-logo" alt={m.visitorteam?.code} />
                  : <div className="match-team-logo" style={{ background: '#222' }} />
                }
                <div className="match-team-name">
                  {m.visitorteam?.name ?? m.visitorteam?.code ?? 'Team 2'}
                </div>
              </div>
            </div>

          </div>
        )
      })}
    </div>
  )
}

/* ─── Main HomePage ─── */
export default function HomePage() {
  const [tab, setTab] = useState('CricShots')
  const tabs = ['CricShots', 'Live', 'Upcoming']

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
        {tabs.map(t => (
          <div key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t}
          </div>
        ))}
      </div>

      <div className="page">
        {tab === 'CricShots' && <CricShotsTab />}
        {tab === 'Live'      && <LiveTab />}
        {tab === 'Upcoming'  && <UpcomingTab />}
      </div>
    </>
  )
}
