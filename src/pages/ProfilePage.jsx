// src/pages/ProfilePage.jsx
import { useState, useEffect } from 'react'
import { signOut } from 'firebase/auth'
import { ref, get } from 'firebase/database'
import { auth, db } from '../firebase/config.js'
import { Avatar, TeamBadge, Empty } from '../components/ui/index.jsx'
import { formatTime, formatCount } from '../utils/constants.js'

export default function ProfilePage({ user, userProfile, onLoginRequired }) {
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  useEffect(() => {
    if (!user) { setLoading(false); return }
    const load = async () => {
      const all = []
      try {
        const [cs, ms, ps] = await Promise.all([
          get(ref(db, 'NoBallZone/chats')),
          get(ref(db, 'NoBallZone/memes')),
          get(ref(db, 'NoBallZone/polls')),
        ])
        cs.forEach(s => { const v = s.val(); if (v?.senderId === user.uid) all.push({ ...v, id: s.key, actType: 'CHAT' }) })
        ms.forEach(s => { const v = s.val(); if (v?.senderId === user.uid) all.push({ ...v, id: s.key, actType: 'MEME' }) })
        ps.forEach(s => { const v = s.val(); if (v?.senderId === user.uid) all.push({ ...v, id: s.key, actType: 'POLL' }) })
      } catch (e) { console.error(e) }
      all.sort((a, b) => b.timestamp - a.timestamp)
      setActivities(all.slice(0, 15))
      setLoading(false)
    }
    load()
  }, [user])

  const handleLogout = async () => {
    await signOut(auth)
    setShowLogoutConfirm(false)
  }

  if (!user) {
    return (
      <>
        <div className="header"><div className="header-logo">Profile</div></div>
        <div className="page">
          <div className="empty" style={{ marginTop: 60 }}>
            <div className="empty-icon">👤</div>
            <div className="empty-text">Login to view your profile</div>
            <button className="primary-btn" style={{ width: 'auto', padding: '10px 28px', marginTop: 12 }} onClick={onLoginRequired}>
              Login
            </button>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="header"><div className="header-logo">Profile</div></div>

      <div className="page">
        {/* Header */}
        <div className="profile-header">
          <div className="profile-avatar">
            {userProfile?.profilePhoto
              ? <img src={userProfile.profilePhoto} alt="avatar" />
              : <Avatar name={userProfile?.username || '?'} size={80} team={userProfile?.iplTeam} />
            }
          </div>
          <div className="profile-name">{userProfile?.username || user.displayName || 'Cricket Fan'}</div>
          {userProfile?.iplTeam && (
            <div style={{ marginTop: 6 }}>
              <TeamBadge team={userProfile.iplTeam} />
            </div>
          )}
          {userProfile?.country && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              📍 {userProfile.country}
            </div>
          )}
          <div className="profile-stats">
            <div className="profile-stat">
              <div className="stat-value" style={{ color: 'var(--green)' }}>
                {formatCount(userProfile?.hits || 0)}
              </div>
              <div className="stat-label">Hits</div>
            </div>
            <div className="profile-stat">
              <div className="stat-value" style={{ color: 'var(--red)' }}>
                {formatCount(userProfile?.misses || 0)}
              </div>
              <div className="stat-label">Misses</div>
            </div>
            <div className="profile-stat">
              <div className="stat-value">{activities.length}</div>
              <div className="stat-label">Posts</div>
            </div>
          </div>
        </div>

        {/* Activity */}
        <div className="section-header">
          <div className="section-title">My Activity</div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <div className="spinner" />
          </div>
        ) : activities.length === 0 ? (
          <Empty icon="📋" text="No activity yet" />
        ) : (
          <div className="activity-scroll">
            {activities.map(a => (
              <div key={a.id} className="activity-card">
                <div className="activity-type">{a.actType}</div>
                {a.memeUrl && <img src={a.memeUrl} className="activity-img" alt="meme" loading="lazy" />}
                {a.imageUrl && <img src={a.imageUrl} className="activity-img" alt="img" loading="lazy" />}
                <div className="activity-content">
                  {a.message || a.question || '📷 Image'}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 5 }}>
                  🏏 {a.hit || 0} · ❌ {a.miss || 0}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Links */}
        <div className="profile-section" style={{ marginTop: 8 }}>
          <div className="profile-section-title">Info</div>
          <div className="profile-link" onClick={() => window.open('https://sites.google.com/view/cricpolicies/home', '_blank')}>
            <span>❓ FAQ</span>
            <span style={{ color: 'var(--text-muted)' }}>›</span>
          </div>
          <div className="profile-link" onClick={() => window.open('https://sites.google.com/view/cricpolicies/terms-and-conditions', '_blank')}>
            <span>📄 Terms & Conditions</span>
            <span style={{ color: 'var(--text-muted)' }}>›</span>
          </div>
          <div className="profile-link" onClick={() => window.open('https://sites.google.com/view/cricpolicies/privacy-policy', '_blank')}>
            <span>🔒 Privacy Policy</span>
            <span style={{ color: 'var(--text-muted)' }}>›</span>
          </div>
        </div>

        <button className="logout-btn" onClick={() => setShowLogoutConfirm(true)}>
          Logout
        </button>
        <div style={{ height: 24 }} />
      </div>

      {/* Logout Confirm Modal */}
      {showLogoutConfirm && (
        <div className="modal-overlay" onClick={() => setShowLogoutConfirm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-handle" />
            <div className="modal-title">Logout?</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Are you sure you want to logout?
            </div>
            <div className="modal-actions">
              <button className="modal-btn cancel" onClick={() => setShowLogoutConfirm(false)}>Cancel</button>
              <button className="modal-btn danger" onClick={handleLogout}>Logout</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
