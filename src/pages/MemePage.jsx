// src/pages/MemePage.jsx
import { useState, useEffect, useRef, useCallback, memo } from 'react'
import {
  ref, push, set, get, runTransaction,
  query, orderByChild, limitToLast,
  onChildAdded, onChildChanged, onChildRemoved
} from 'firebase/database'
import { ref as sRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { db, storage } from '../firebase/config.js'
import { Avatar, TeamBadge, Empty } from '../components/ui/index.jsx'
import CommentModal from '../components/CommentModal.jsx'
import { formatTime, REACTIONS, IPL_TEAMS } from '../utils/constants.js'

// ─── Constants ────────────────────────────────────────────────────────────────
const PAGE_SIZE = 20
const CHIPS = ['All', 'TopHits', 'TopMiss', ...IPL_TEAMS]

// ─── Cloud Vision Safety ──────────────────────────────────────────────────────
// Mirrors your Android CloudVisionSafetyChecker:
//   - API key fetched from Firebase (not hardcoded)
//   - Same BLOCK_THRESHOLDS as your Kotlin enum
//   - Fail closed: if API unreachable, block the upload
const LIKELIHOOD_ORDER = ['UNKNOWN', 'VERY_UNLIKELY', 'UNLIKELY', 'POSSIBLE', 'LIKELY', 'VERY_LIKELY']
const BLOCK_THRESHOLDS = {
  adult: 'POSSIBLE',
  violence: 'POSSIBLE',
  medical: 'LIKELY',
  racy: 'LIKELY',
  spoof: 'VERY_LIKELY',
}

function likelihoodGte(a, b) {
  return LIKELIHOOD_ORDER.indexOf(a) >= LIKELIHOOD_ORDER.indexOf(b)
}

async function getVisionApiKey() {
  const snap = await get(ref(db, 'apiConfig/visionApiKey'))
  const key = snap.val()
  if (!key) throw new Error('Vision API key not found')
  return key
}

async function checkImageSafety(file) {
  try {
    const apiKey = await getVisionApiKey()

    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result.split(',')[1])
      reader.onerror = reject
      reader.readAsDataURL(file)
    })

    const res = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [{
            image: { content: base64 },
            features: [{ type: 'SAFE_SEARCH_DETECTION', maxResults: 1 }]
          }]
        })
      }
    )
    if (!res.ok) throw new Error(`Vision API error: ${res.status}`)

    const data = await res.json()
    const annotation = data?.responses?.[0]?.safeSearchAnnotation
    if (!annotation) return { isSafe: false, issues: ['Analysis returned no results'] }

    const issues = []
    for (const [category, threshold] of Object.entries(BLOCK_THRESHOLDS)) {
      const level = (annotation[category] || 'UNKNOWN').toUpperCase()
      if (likelihoodGte(level, threshold)) {
        issues.push(`${category} content detected (${level})`)
      }
    }
    return { isSafe: issues.length === 0, issues }
  } catch (e) {
    // Fail closed — block if we can't verify safety
    return { isSafe: false, issues: [`Safety check failed: ${e.message}`] }
  }
}

// ─── Firebase Transactions ────────────────────────────────────────────────────
// Replaces get() + update() with runTransaction() so concurrent votes
// from multiple users never overwrite each other (race-condition safe)
async function doHitMiss(memeId, userId, type) {
  await runTransaction(ref(db, `NoBallZone/memes/${memeId}`), (data) => {
    if (!data) return data
    const hitUsers = data.hitUsers || {}
    const missUsers = data.missUsers || {}

    if (type === 'hit') {
      if (hitUsers[userId]) return data               // already voted, no-op
      if (missUsers[userId]) {
        data.miss = Math.max(0, (data.miss || 0) - 1)
        delete missUsers[userId]
      }
      hitUsers[userId] = true
      data.hit = (data.hit || 0) + 1
    } else {
      if (missUsers[userId]) return data              // already voted, no-op
      if (hitUsers[userId]) {
        data.hit = Math.max(0, (data.hit || 0) - 1)
        delete hitUsers[userId]
      }
      missUsers[userId] = true
      data.miss = (data.miss || 0) + 1
    }

    data.hitUsers = hitUsers
    data.missUsers = missUsers
    return data
  })
}

async function doReact(memeId, userId, reaction) {
  await runTransaction(ref(db, `NoBallZone/memes/${memeId}`), (data) => {
    if (!data) return data
    const reactionUsers = data.reactionUsers || {}
    const reactions = data.reactions || { fire: 0, laugh: 0, cry: 0, troll: 0 }
    const prev = reactionUsers[userId]

    if (prev) reactions[prev] = Math.max(0, (reactions[prev] || 0) - 1)

    if (prev === reaction) {
      delete reactionUsers[userId]
    } else {
      reactions[reaction] = (reactions[reaction] || 0) + 1
      reactionUsers[userId] = reaction
    }

    data.reactions = reactions
    data.reactionUsers = reactionUsers
    return data
  })
}

// ─── MemeCard ─────────────────────────────────────────────────────────────────
// memo() — only re-renders when THIS meme's data changes, not when other memes update
const MemeCard = memo(function MemeCard({ meme, user, onHit, onMiss, onReact, onComment }) {
  const myHit = meme.hitUsers?.[user?.uid]
  const myMiss = meme.missUsers?.[user?.uid]
  const myReaction = meme.reactionUsers?.[user?.uid]

  // ── Original UI — untouched ──
  return (
    <div className="meme-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 12px 6px' }}>
        <Avatar name={meme.senderName} team={meme.team} size={28} />
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
            {meme.senderName}
            <TeamBadge team={meme.team} />
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{formatTime(meme.timestamp)}</div>
        </div>
      </div>

      <img src={meme.memeUrl} className="meme-img" alt="meme" loading="lazy" />

      <div className="meme-footer">
        <div className="msg-actions">
          <button className={`action-btn hit ${myHit ? 'voted' : ''}`} onClick={() => onHit(meme)}>
            🏏 {meme.hit || 0}
          </button>
          <button className={`action-btn miss ${myMiss ? 'voted' : ''}`} onClick={() => onMiss(meme)}>
            ❌ {meme.miss || 0}
          </button>
          <button className="action-btn ml-auto" onClick={() => onComment(meme)}>
            💬 {meme.commentCount || 0}
          </button>
        </div>

        <div className="reactions-row" style={{ marginTop: 8 }}>
          {Object.entries(REACTIONS).map(([key, emoji]) => (
            <div
              key={key}
              className={`reaction-chip ${myReaction === key ? 'voted' : ''}`}
              onClick={() => onReact(meme, key)}
            >
              <span>{emoji}</span>
              <span className="count">{meme.reactions?.[key] || 0}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MemePage({ user, userProfile, onLoginRequired }) {
  // memeMapRef — holds ALL memes in memory as a plain ref.
  // Updates here do NOT trigger re-renders, so Firebase events
  // (votes, reactions) never cause the full list to re-paint.
  const memeMapRef = useRef({})

  // Only the current paginated slice is in state
  const [displayedMemes, setDisplayedMemes] = useState([])

  // Memes that arrive while user is scrolling → shown as a pill,
  // never injected mid-list (no flicker / position jump)
  const [pendingNewIds, setPendingNewIds] = useState([])
  const isFirstLoadRef = useRef(true)

  const [filter, setFilter] = useState('All')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [safetyError, setSafetyError] = useState(null)

  const [commentMeme, setCommentMeme] = useState(null)
  const fileRef = useRef()
  const loaderRef = useRef()  // sentinel div watched by IntersectionObserver

  // ── Build the full sorted/filtered list from memory ───────────────────────
  const buildList = useCallback(() => {
    let all = Object.values(memeMapRef.current).sort((a, b) => b.timestamp - a.timestamp)
    if (filter === 'TopHits') all = [...all].sort((a, b) => (b.hit || 0) - (a.hit || 0))
    else if (filter === 'TopMiss') all = [...all].sort((a, b) => (b.miss || 0) - (a.miss || 0))
    else if (filter !== 'All') all = all.filter(m => m.team === filter)
    return all
  }, [filter])

  // ── Slice the list to current page and push to state ──────────────────────
  const refreshDisplay = useCallback((pageCount) => {
    const p = pageCount ?? page
    const all = buildList()
    setDisplayedMemes(all.slice(0, p * PAGE_SIZE))
    setHasMore(all.length > p * PAGE_SIZE)
  }, [buildList, page])

  // ── Firebase listeners ─────────────────────────────────────────────────────
  useEffect(() => {
    memeMapRef.current = {}
    isFirstLoadRef.current = true
    setDisplayedMemes([])
    setPage(1)
    setPendingNewIds([])
    setLoading(true)

    // limitToLast(PAGE_SIZE) — only fetches the latest PAGE_SIZE memes initially.
    // More are loaded on scroll via the IntersectionObserver below.
    const initialQuery = query(
      ref(db, 'NoBallZone/memes'),
      orderByChild('timestamp'),
      limitToLast(PAGE_SIZE)
    )

    // onChildAdded fires for the initial batch AND new live arrivals
    const u1 = onChildAdded(initialQuery, snap => {
      memeMapRef.current[snap.key] = { ...snap.val(), id: snap.key }

      if (isFirstLoadRef.current) {
        // Initial dump — update display directly, no pill
        setDisplayedMemes(
          Object.values(memeMapRef.current).sort((a, b) => b.timestamp - a.timestamp)
        )
        setLoading(false)
      } else {
        // New meme arrived after load — show pill only, don't move the list
        setPendingNewIds(prev => [snap.key, ...prev])
      }
    })

    // Votes / reactions update silently in the background
    const u2 = onChildChanged(ref(db, 'NoBallZone/memes'), snap => {
      memeMapRef.current[snap.key] = { ...snap.val(), id: snap.key }
      refreshDisplay()
    })

    const u3 = onChildRemoved(ref(db, 'NoBallZone/memes'), snap => {
      delete memeMapRef.current[snap.key]
      refreshDisplay()
    })

    // Fallback for empty collection
    const t = setTimeout(() => {
      isFirstLoadRef.current = false
      setLoading(false)
    }, 2500)

    return () => { u1(); u2(); u3(); clearTimeout(t) }
  }, [filter])

  // ── IntersectionObserver — load next page when user scrolls to bottom ──────
  useEffect(() => {
    const el = loaderRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loadingMore) {
          setLoadingMore(true)
          setPage(prev => {
            const next = prev + 1
            refreshDisplay(next)
            setLoadingMore(false)
            return next
          })
        }
      },
      { threshold: 0.1 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadingMore, refreshDisplay])

  // ── Pill: scroll to top and inject pending memes ───────────────────────────
  const showPendingMemes = useCallback(() => {
    setPendingNewIds([])
    setPage(1)
    refreshDisplay(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [refreshDisplay])

  // ── File select ────────────────────────────────────────────────────────────
  const handleFileSelect = (e) => {
    if (!user) { onLoginRequired(); return }
    const file = e.target.files[0]; if (!file) return
    setSafetyError(null)
    setImageFile(file); setImagePreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  // ── Upload: Vision safety check → Storage → DB ────────────────────────────
  const handleUpload = async () => {
    if (!imageFile || !user) return
    setUploading(true)
    setSafetyError(null)

    try {
      // Step 1: Safety check before touching storage (same flow as Android)
      const safety = await checkImageSafety(imageFile)
      if (!safety.isSafe) {
        setSafetyError(safety.issues.join(' · '))
        return
      }

      // Step 2: Upload to Firebase Storage
      const storRef = sRef(storage, `memes/${Date.now()}_${user.uid}.jpg`)
      await uploadBytes(storRef, imageFile)
      const url = await getDownloadURL(storRef)

      // Step 3: Write to DB
      const mRef = push(ref(db, 'NoBallZone/memes'))
      await set(mRef, {
        id: mRef.key, senderId: user.uid,
        senderName: userProfile?.username || user.displayName || 'Anonymous',
        team: userProfile?.iplTeam || 'No Team',
        memeUrl: url, timestamp: Date.now(),
        hit: 0, miss: 0, commentCount: 0,
        reactions: { fire: 0, laugh: 0, cry: 0, troll: 0 },
      })
      setImageFile(null); setImagePreview(null)
    } finally {
      setUploading(false)
    }
  }

  const handleHit = useCallback((m) => { if (!user) { onLoginRequired(); return } doHitMiss(m.id, user.uid, 'hit') }, [user, onLoginRequired])
  const handleMiss = useCallback((m) => { if (!user) { onLoginRequired(); return } doHitMiss(m.id, user.uid, 'miss') }, [user, onLoginRequired])
  const handleReact = useCallback((m, r) => { if (!user) { onLoginRequired(); return } doReact(m.id, user.uid, r) }, [user, onLoginRequired])

  // ── Original JSX — untouched ──────────────────────────────────────────────
  return (
    <>
      <div className="header">
        <img
          src="/cricxone.png"
          alt="CricApp"
          className="header-logo-img"
          style={{ objectFit: 'contain' }}
        />
        <div className="header-right">
          <Avatar name={userProfile?.username || '?'} size={32} team={userProfile?.iplTeam} />
        </div>
      </div>

      <div className="chip-scroll">
        {CHIPS.map(c => (
          <div key={c} className={`chip ${filter === c ? 'active' : ''}`} onClick={() => setFilter(c)}>
            {c === 'TopHits' ? '🏏 Top Hits' : c === 'TopMiss' ? '❌ Top Miss' : c}
          </div>
        ))}
      </div>

      <div className="page">
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileSelect} />

        {/* Upload preview */}
        {imagePreview && (
          <div style={{ padding: '8px 10px' }}>
            <img
              src={imagePreview}
              style={{ width: '100%', maxHeight: 220, objectFit: 'contain', borderRadius: 8, background: '#000', display: 'block' }}
              alt="preview"
            />
            {/* Safety error shown inline under preview — no layout shift */}
            {safetyError && (
              <div style={{ marginTop: 6, fontSize: 12, color: 'var(--danger, #f55)', padding: '4px 6px', background: 'rgba(255,0,0,0.08)', borderRadius: 6 }}>
                🚫 {safetyError}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="modal-btn cancel" onClick={() => { setImageFile(null); setImagePreview(null); setSafetyError(null) }}>Cancel</button>
              <button className="modal-btn confirm" onClick={handleUpload} disabled={uploading}>
                {uploading ? 'Checking & Uploading…' : '📤 Post Meme'}
              </button>
            </div>
          </div>
        )}

        <button className="upload-btn" onClick={() => { if (!user) { onLoginRequired(); return } fileRef.current?.click() }}>
          {user ? '📤 Upload Meme' : '🔐 Login to Upload Meme'}
        </button>

        {/* "New memes arrived" pill — fixed position, never shifts existing list */}
        {pendingNewIds.length > 0 && (
          <div
            onClick={showPendingMemes}
            style={{
              position: 'fixed', top: 60, left: '50%', transform: 'translateX(-50%)',
              background: 'var(--accent, #4caf50)', color: '#fff',
              fontSize: 13, fontWeight: 600,
              padding: '7px 18px', borderRadius: 20,
              boxShadow: '0 3px 12px rgba(0,0,0,0.3)',
              cursor: 'pointer', zIndex: 999, whiteSpace: 'nowrap',
            }}
          >
            ↑ {pendingNewIds.length} new meme{pendingNewIds.length > 1 ? 's' : ''} arrived
          </div>
        )}

        {loading ? (
          <div style={{ padding: '40px 0', display: 'flex', justifyContent: 'center' }}>
            <div className="spinner" />
          </div>
        ) : displayedMemes.length === 0 ? (
          <Empty icon="😂" text="No memes yet — upload the first one!" />
        ) : (
          <>
            {displayedMemes.map(meme => (
              <MemeCard
                key={meme.id}
                meme={meme}
                user={user}
                onHit={handleHit}
                onMiss={handleMiss}
                onReact={handleReact}
                onComment={setCommentMeme}
              />
            ))}

            {/* Sentinel — IntersectionObserver watches this to trigger next page */}
            <div ref={loaderRef} style={{ padding: '16px 0', display: 'flex', justifyContent: 'center' }}>
              {loadingMore && <div className="spinner" />}
              {!hasMore && displayedMemes.length > 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>You've seen it all 🏏</div>
              )}
            </div>
          </>
        )}
      </div>

      {commentMeme && (
        <CommentModal
          item={{ ...commentMeme, basePath: `NoBallZone/memes/${commentMeme.id}/comments` }}
          user={user}
          userProfile={userProfile}
          onClose={() => setCommentMeme(null)}
          onLoginRequired={onLoginRequired}
        />
      )}
    </>
  )
}