// src/components/CommentModal.jsx
import { useState, useEffect } from 'react'
import { ref, onValue, off, push, set, get, update } from 'firebase/database'
import { db } from '../firebase/config.js'
import { Avatar } from './ui/index.jsx'
import { formatTime, getTeamColor } from '../utils/constants.js'

export default function CommentModal({ item, user, userProfile, onClose, onLoginRequired }) {
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  const isPoll = !!item.question
  const basePath = isPoll
    ? `NoBallZone/polls/${item.id}/comments`
    : `NoBallZone/chats/${item.id}/comments`

  useEffect(() => {
    const r = ref(db, basePath)
    const unsub = onValue(r, snap => {
      const data = snap.val() || {}
      setComments(Object.values(data).sort((a, b) => a.timestamp - b.timestamp))
    })
    return () => off(r, 'value', unsub)
  }, [basePath])

  const send = async () => {
    if (!user) { onLoginRequired(); return }
    if (!text.trim() || sending) return
    setSending(true)
    try {
      const cRef = push(ref(db, basePath))
      await set(cRef, {
        id: cRef.key,
        senderId: user.uid,
        senderName: userProfile?.username || user.displayName || 'Anonymous',
        team: userProfile?.iplTeam || 'No Team',
        message: text.trim(),
        timestamp: Date.now(),
      })
      const parentPath = isPoll
        ? `NoBallZone/polls/${item.id}`
        : `NoBallZone/chats/${item.id}`
      const snap = await get(ref(db, parentPath))
      const cnt = (snap.val()?.commentCount || 0) + 1
      await update(ref(db, parentPath), { commentCount: cnt })
      setText('')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        style={{ display: 'flex', flexDirection: 'column', gap: 0 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-handle" />
        <div className="modal-title">
          💬 Comments {comments.length > 0 && `(${comments.length})`}
        </div>

        {/* Original message preview */}
        <div style={{
          background: 'var(--surface2)', borderRadius: 8, padding: '8px 10px',
          marginBottom: 14, fontSize: 12, color: '#aaa', borderLeft: '3px solid var(--accent)'
        }}>
          <strong style={{ color: 'var(--text)' }}>{item.senderName}:</strong>{' '}
          {item.question || item.message || '📷 Image'}
        </div>

        {/* Comments list */}
        <div style={{ flex: 1, overflowY: 'auto', maxHeight: '45vh', marginBottom: 12 }}>
          {comments.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>
              No comments yet. Be the first!
            </div>
          ) : comments.map(c => (
            <div key={c.id} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <Avatar name={c.senderName} team={c.team} size={28} />
              <div style={{ flex: 1 }}>
                <div style={{
                  background: 'var(--surface2)', borderRadius: '0 10px 10px 10px',
                  padding: '8px 11px',
                }}>
                  <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                    {c.senderName}
                    {c.team && c.team !== 'No Team' && (
                      <span style={{ color: getTeamColor(c.team), marginLeft: 5, fontSize: 9, fontWeight: 700 }}>
                        {c.team}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#ddd', lineHeight: 1.4 }}>{c.message}</div>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3, paddingLeft: 4 }}>
                  {formatTime(c.timestamp)}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Input */}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="chat-input"
            placeholder={user ? 'Add a comment…' : 'Login to comment'}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            readOnly={!user}
            onClick={() => !user && onLoginRequired()}
          />
          <button className="send-btn" onClick={send} disabled={sending || !text.trim()}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="#000">
              <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
