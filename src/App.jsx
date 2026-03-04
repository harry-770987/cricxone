// src/App.jsx
import { useState, useEffect } from 'react'
import { useAuth, useUserProfile } from './hooks/useAuth.js'
import { SignInPage, SignUpPage } from './pages/AuthPage.jsx'
import HomePage from './pages/HomePage.jsx'
import ChatPage from './pages/ChatPage.jsx'
import LeaderboardPage from './pages/LeaderboardPage.jsx'
import MemePage from './pages/MemePage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import { getStorage, ref as storageRef, getDownloadURL } from 'firebase/storage'

/* ── SVG Icons ── */
function HomeIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg> }
function ChatIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg> }
function LeaderboardIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 20V10M12 20V4M6 20v-6" /></svg> }
function MemeIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M8 13s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg> }
function ProfileIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg> }
const NAV_ITEMS = [
  { key: 'home', label: 'Home', Icon: HomeIcon },
  { key: 'chat', label: 'NoBallZone', Icon: ChatIcon },
  { key: 'leaderboard', label: 'Leaderboard', Icon: LeaderboardIcon },
  { key: 'meme', label: 'Memes', Icon: MemeIcon },
  { key: 'profile', label: 'Profile', Icon: ProfileIcon },
]

/* ── Login Required Modal ── */
function LoginModal({ onLogin, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="modal-title">🔐 Login Required</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
          Please login to interact with the community.
        </div>
        <div className="modal-actions">
          <button className="modal-btn cancel" onClick={onClose}>Cancel</button>
          <button className="modal-btn confirm" onClick={onLogin}>Login</button>
        </div>
      </div>
    </div>
  )
}

/* ── Splash screen ── */
function Splash() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', background: 'var(--bg)', flexDirection: 'column', gap: 16,
    }}>
      {/* Mobile: bigger logo, Desktop: smaller */}
      <img
        src="/logo_cric.png"
        alt="CricApp"
        className="header-logo-img"
        style={{ objectFit: 'contain' }}
      />
      <div className="spinner" />
    </div>
  )
}

export default function App() {
  const { user, loading } = useAuth()
  const userProfile = useUserProfile(user?.uid)
  const [tab, setTab] = useState('home')
  const [authMode, setAuthMode] = useState(null)
  const [loginPrompt, setLoginPrompt] = useState(false)
  const [apkUrl, setApkUrl] = useState(null)

  useEffect(() => {
    const storage = getStorage()
    getDownloadURL(storageRef(storage, 'apk/Cric_web2.apk'))
      .then(url => setApkUrl(url))
      .catch(err => console.error('APK URL error:', err))
  }, [])

  if (loading) return <Splash />

  if (authMode === 'signin') {
    return <SignInPage
      onSwitch={() => setAuthMode('signup')}
      onSuccess={() => setAuthMode(null)}
    />
  }
  if (authMode === 'signup') {
    return <SignUpPage
      onSwitch={() => setAuthMode('signin')}
      onSuccess={() => setAuthMode(null)}
    />
  }

  const onLoginRequired = () => setLoginPrompt(true)

  const pages = {
    home: <HomePage user={user} userProfile={userProfile} onLoginRequired={onLoginRequired} />,
    chat: <ChatPage user={user} userProfile={userProfile} onLoginRequired={onLoginRequired} />,
    leaderboard: <LeaderboardPage />,
    meme: <MemePage user={user} userProfile={userProfile} onLoginRequired={onLoginRequired} />,
    profile: <ProfilePage user={user} userProfile={userProfile} onLoginRequired={onLoginRequired} />,
  }

  return (
    <div className="app-shell">

      {/* ── SIDEBAR (desktop ≥ 768px) ── */}
      <aside className="sidebar">
        <div className="sidebar-logo"> <img
          src="/logo_cric.png"
          alt="CricApp"
          className="header-logo-img"
          style={{ objectFit: 'contain' }}
        /></div>
        {NAV_ITEMS.map(({ key, label, Icon }) => (
          <div
            key={key}
            className={`sidebar-item ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon />
            {label}
          </div>
        ))}

        {/* Auth status at bottom of sidebar */}
        <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 14px' }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'var(--accent-dim)', border: '2px solid var(--accent)',
                overflow: 'hidden', flexShrink: 0,
              }}>
                {userProfile?.profilePhoto
                  ? <img src={userProfile.profilePhoto} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="avatar" />
                  : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
                    {(userProfile?.username || user.displayName || '?')[0].toUpperCase()}
                  </div>
                }
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {userProfile?.username || user.displayName || 'Cricket Fan'}
                </div>
                {userProfile?.iplTeam && (
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>
                    {userProfile.iplTeam}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="sidebar-item" onClick={() => setAuthMode('signin')}
              style={{ color: 'var(--accent)', fontWeight: 700 }}>
              <ProfileIcon />
              Login / Sign Up
            </div>
          )}
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="main-area">
        <div className="content-wrapper">

          {/* Center panel */}
          <div className="content-panel">
            {pages[tab]}
          </div>

          {/* Right info panel (desktop only) */}
          {(tab === 'chat' || tab === 'home' || tab === 'meme' || tab === 'leaderboard') && (
            <div className="desktop-info" style={{ display: 'none' }}>

              {/* Quick Stats */}
              <div>
                <div className="desktop-info-title">Quick Stats</div>
                {user ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ background: 'var(--surface)', borderRadius: 10, padding: '12px 14px', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>YOUR TEAM</div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>{userProfile?.iplTeam || 'No Team'}</div>
                    </div>
                    <div style={{ background: 'var(--surface)', borderRadius: 10, padding: '12px 14px', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-around' }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900, color: 'var(--green)' }}>{userProfile?.hits || 0}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>HITS</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900, color: 'var(--red)' }}>{userProfile?.misses || 0}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>MISSES</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ background: 'var(--surface)', borderRadius: 10, padding: '16px', border: '1px solid var(--border)', textAlign: 'center' }}>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                      Join thousands of cricket fans
                    </div>
                    <button className="primary-btn" style={{ width: '100%', padding: '10px' }} onClick={() => setAuthMode('signin')}>
                      Login
                    </button>
                    <button onClick={() => setAuthMode('signup')} style={{ marginTop: 8, width: '100%', padding: '9px', background: 'transparent', border: '1px solid var(--border)', borderRadius: 7, color: 'var(--text-muted)', fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                      Create Account
                    </button>
                  </div>
                )}
              </div>

              {/* Links */}
              <div>
                <div className="desktop-info-title">Links</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {[
                    ['❓ FAQ', 'https://sites.google.com/view/cricpolicies/home'],
                    ['📄 Terms', 'https://sites.google.com/view/cricpolicies/terms-and-conditions'],
                    ['🔒 Privacy', 'https://sites.google.com/view/cricpolicies/privacy-policy'],
                  ].map(([label, url]) => (
                    <a key={label} href={url} target="_blank" rel="noopener noreferrer"
                      style={{ fontSize: 12.5, color: 'var(--text-muted)', textDecoration: 'none', padding: '7px 10px', borderRadius: 7, background: 'var(--surface)', border: '1px solid var(--border)', display: 'block', transition: 'color 0.15s' }}
                      onMouseEnter={e => e.target.style.color = 'var(--accent)'}
                      onMouseLeave={e => e.target.style.color = 'var(--text-muted)'}
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>

              {/* Download App */}
              {/* Download App */}
              <div>
                <div className="desktop-info-title">Download App</div>

                <a
                href={apkUrl ?? '#'}
                download="CricApp.apk"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '14px 16px',
                  background: '#000',
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: '#fff',
                  border: '1px solid #333',
                  opacity: apkUrl ? 1 : 0.6,
                  pointerEvents: apkUrl ? 'auto' : 'none',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = '#1a1a1a'
                  e.currentTarget.style.borderColor = '#555'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = '#000'
                  e.currentTarget.style.borderColor = '#333'
                }}
                ><div style={{
                  width: 36, height: 36, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                    <svg width="36" height="36" viewBox="0 0 100 100">
                      <defs>
                        <radialGradient id="ball" cx="40%" cy="35%" r="60%">
                          <stop offset="0%" stopColor="#ff6b6b" />
                          <stop offset="100%" stopColor="#c0392b" />
                        </radialGradient>
                      </defs>
                      {/* Ball */}
                      <circle cx="50" cy="50" r="46" fill="url(#ball)" />
                      {/* Seam lines */}
                      <path d="M50 4 Q70 25 70 50 Q70 75 50 96" fill="none" stroke="#8B0000" strokeWidth="2.5" opacity="0.6" />
                      <path d="M50 4 Q30 25 30 50 Q30 75 50 96" fill="none" stroke="#8B0000" strokeWidth="2.5" opacity="0.6" />
                      {/* Seam stitches left */}
                      <path d="M36 22 Q32 30 33 38" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                      <path d="M34 42 Q31 50 33 58" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                      <path d="M36 62 Q33 70 37 78" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                      {/* Seam stitches right */}
                      <path d="M64 22 Q68 30 67 38" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                      <path d="M66 42 Q69 50 67 58" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                      <path d="M64 62 Q67 70 63 78" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                      {/* Shine */}
                      <ellipse cx="35" cy="32" rx="10" ry="6" fill="#fff" opacity="0.15" transform="rotate(-30 35 32)" />
                    </svg>
                  </div>

                <div>
                  <div style={{ fontSize: 9, color: '#aaa', letterSpacing: 0.5, textTransform: 'uppercase' }}>Get it on</div>
                  <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 0.2, marginTop: 1 }}>CricApp APK</div>
                </div>

                <div style={{
                  marginLeft: 'auto', fontSize: 10, fontWeight: 600,
                  background: '#22c55e', color: '#000',
                  padding: '3px 8px', borderRadius: 20,
                }}>
                  FREE
                </div>
              </a>
              </div>

            </div>
          )}
      </div>

      {/* ── BOTTOM NAV (mobile < 768px) ── */}
      <nav className="bottom-nav">
        {NAV_ITEMS.map(({ key, label, Icon }) => (
          <div
            key={key}
            className={`nav-item ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon />
            <span>{label}</span>
          </div>
        ))}
      </nav>
      </div>
      
      

      {/* Login prompt modal */ }
  {
    loginPrompt && (
      <LoginModal
        onLogin={() => { setLoginPrompt(false); setAuthMode('signin') }}
        onClose={() => setLoginPrompt(false)}
      />
    )
  }
    </div >
  )
}