// src/pages/ChatPage.jsx
// Optimized: transactions, pagination, no-flicker new arrivals
// + ChatModerationService ported from Android Kotlin (Perspective API + local word lists)

import { useState, useEffect, useRef, useCallback, memo } from 'react'
import {
  ref, push, set, get, runTransaction,
  query, orderByChild, limitToLast,
  onChildAdded, onChildChanged, onChildRemoved, update
} from 'firebase/database'
import { ref as sRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { db, storage } from '../firebase/config.js'
import { Avatar } from '../components/ui/index.jsx'
import MessageCard from '../components/MessageCard.jsx'
import CommentModal from '../components/CommentModal.jsx'
import { IPL_TEAMS, formatCount } from '../utils/constants.js'

const PAGE_SIZE = 20
const CHIPS = ['All', 'TopHits', 'TopMiss', 'Polls', ...IPL_TEAMS]

// ─── ChatModerationService ────────────────────────────────────────────────────
// Ported from Android ChatModerationService.kt — same 3-step flow:
//   Step 1: Local word list check (fast, no network)
//   Step 2: Hinglish/obfuscation pattern check (regex)
//   Step 3: Perspective API (fallback approve if API unavailable)

const HINGLISH_PROHIBITED = new Set([
  'chutiya', 'madarchod', 'behenchod', 'bhosdike', 'gandu', 'randi', 'lauda',
  'chodu', 'lodu', 'land', 'jhatu', 'bhadva', 'bhosadike', 'chutiye', 'gaandu',
  'harami', 'kamina', 'saala', 'rand', 'bkl', 'mc', 'bc', 'mkc', 'bhosdi',
  'laudu', 'lavdhya', 'lavdha', 'lavdhe', 'lawdhe', 'laud', 'lauda', 'madar',
  'madarjaat', 'bhonsdike', 'lodey', 'gadha', 'kutte', 'chu', 'chep', 'chichora',
  'teri maa', 'teri ma', 'teri behn', 'baap ke', 'maaki',
  'gaand mara', 'maa chuda', 'bhains ki',
  'madharchod', 'maderchod', 'madarjaat', 'banchod', 'benchod', 'gandoo',
  'chutiyapa', 'chutiyagiri', 'randaap', 'randipana', 'bhosadpappu',
  'chwtiya', 'g@ndu', 'm@d@rchod', 'bh3nch0d', 'r@nd1', 'ch00t', 'l@ud@',
  'bh0$ d!ke', 'l0du', 'chut!y@', 'r@nd', 'bc', 'mc', 'bsdk', 'mkc', 'bhsdk',
])

const HINDI_PROHIBITED = new Set([
  'गांडू', 'लवड़्या', 'भोसडी', 'चुतिया', 'मादरचोद',
  'बहनचोद', 'भोसड़ीके', 'लंड', 'रंडी', 'लौड़ा',
  'झाटू', 'झांट', 'चोदू', 'चूत', 'गांड',
  'टट्टी', 'मुठ', 'हरामी', 'हरामखोर', 'कुत्ता', 'कुत्ती',
  'साला', 'कंजर', 'भोसड़ी', 'भोसड़ा', 'रांड',
  'लोडू', 'लोड़ा', 'चुदाई', 'गधा', 'सुअर', 'कमीने',
])

const ENGLISH_PROHIBITED = new Set([
  'fuck', 'fucking', 'fucker', 'motherfucker', 'motherfucking', 'mothafucka',
  'shit', 'bullshit', 'horseshit', 'shithead', 'shitty', 'shitting',
  'asshole', 'ass', 'arse', 'arsehole', 'asswipe', 'asshat',
  'bitch', 'bitching', 'bitchy', 'son of a bitch', 'sob',
  'cunt', 'twat', 'pussy', 'dick', 'cock', 'dickhead', 'dickwad',
  'whore', 'slut', 'hoe', 'hooker', 'prostitute',
  'bastard', 'douchebag', 'douche', 'wanker', 'jackass',
  'nigger', 'nigga', 'chink', 'gook', 'spic', 'wetback', 'kike',
  'paki', 'raghead', 'towelhead', 'beaner', 'cracker', 'honky',
  'blowjob', 'handjob', 'rimjob', 'anal', 'cum', 'cumming', 'jizz',
  'orgasm', 'masturbate', 'masturbation', 'fap',
  'f*ck', 'sh*t', 'a**hole', 'b*tch', 'c*nt', 'd*ck', 'p*ssy',
  'fck', 'fuk', 'fuq', 'sht', 'azz', 'a$$', 'b!tch',
  'wtf', 'stfu', 'gtfo', 'omfg',
])

// Pre-compiled regex patterns (mirrors precompilePatterns() in Kotlin)
const LEET_PATTERNS = [
  /[f]+[\W_]*[u4]+[\W_]*[c]+[\W_]*[k]+/i,
  /[s5]+[\W_]*[h]+[\W_]*[i1!]+[\W_]*[t7]+/i,
  /[b8]+[\W_]*[i1!]+[\W_]*[t7]+[\W_]*[c]+[\W_]*[h]+/i,
  /[a@4]+[\W_]*[s5$]+[\W_]*[s5$]+/i,
]

const SPLIT_WORD_PATTERNS = [
  /f[\W_]*u[\W_]*c[\W_]*k/i,
  /s[\W_]*h[\W_]*i[\W_]*t/i,
  /b[\W_]*i[\W_]*t[\W_]*c[\W_]*h/i,
  /c[\W_]*u[\W_]*n[\W_]*t/i,
]

const HINGLISH_PATTERNS = [
  /ch[u*o0@][t*][i*1!][y*][a*@4]/i,
  /m[a*@4][d*][a*@4][r*][c*][h*][o*0][d*]/i,
  /b[h*][o*0][s*$][d*][i*1!][k*][e*3]/i,
  /\bb[\s*\-_]*[c*]\b/i,
  /\bm[\s*\-_]*[c*]\b/i,
  /\bb[\s*\-_]*[s*$][\s*\-_]*[d*][\s*\-_]*[k*]\b/i,
  /t[e*3]ri[\s*\-_]*m[a*@4][a*@4]/i,
  /m[a*@4][a*@4][\s*\-_]*k[i*1!]/i,
  /b[e*3]h[e*3]n[\s*\-_]*k[e*3]/i,
]

const HINTECH_PATTERNS = [
  /[g][4a@][n][d][u0o]/i,
  /[l][a@4][u][d][a@4]/i,
  /[r][a@4][n][d][i1!]/i,
]

const HINGLISH_INDICATORS = ['kya', 'hai', 'nahi', 'karo', 'mat', 'aap', 'tum', 'hum', 'mein', 'ko', 'se']

function containsNonEnglish(text) {
  return /[^\x00-\x7F]|[\u0900-\u097F]|[\u0980-\u09FF]|[\u0A00-\u0A7F]/.test(text)
}

function containsHinglishPatterns(text) {
  const lower = text.toLowerCase()
  if (HINGLISH_INDICATORS.some(w => new RegExp(`\\b${w}\\b`).test(lower))) return true
  return /[a-zA-Z]/.test(text) && (text.includes('ki') || text.includes('ka') || text.includes('ko') || text.includes('hai'))
}

function localWordCheck(message) {
  const lower = message.toLowerCase()
  const allWords = [...HINDI_PROHIBITED, ...ENGLISH_PROHIBITED, ...HINGLISH_PROHIBITED]

  for (const word of allWords) {
    if (
      lower.includes(` ${word} `) ||
      lower.startsWith(`${word} `) ||
      lower.endsWith(` ${word}`) ||
      lower === word
    ) return true
  }

  for (const pat of [...LEET_PATTERNS, ...SPLIT_WORD_PATTERNS, ...HINGLISH_PATTERNS, ...HINTECH_PATTERNS]) {
    if (pat.test(lower)) return true
  }

  for (const word of allWords) {
    if (word.length < 3) continue
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) return true
  }

  return false
}

async function getPerspectiveApiKey() {
  const snap = await get(ref(db, 'apiConfig/perspectiveApiKey'))
  const key = snap.val()
  if (!key) throw new Error('Perspective API key not found')
  return key
}

// Step 3: Perspective API — mirrors createModerationRequest() + processModerationResponse()
async function perspectiveCheck(message) {
  const apiKey = await getPerspectiveApiKey()
  const hasHindi = /[\u0900-\u097F]/.test(message)
  const hasHinglish = containsHinglishPatterns(message)
  const hasNonEn = containsNonEnglish(message) || hasHinglish

  const languages = ['en']
  if (hasHindi) languages.push('hi')
  if (hasHinglish) languages.push('hi-en')

  const requestedAttributes = {
    TOXICITY: {}, SEVERE_TOXICITY: {}, IDENTITY_ATTACK: {},
    INSULT: {}, PROFANITY: {}, THREAT: {},
    ...(!hasHindi && !hasHinglish ? { SEXUALLY_EXPLICIT: {} } : {}),
  }

  const res = await fetch(
    `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        comment: { text: message },
        languages,
        requestedAttributes,
      }),
    }
  )

  if (!res.ok) throw new Error(`Perspective API error: ${res.status}`)
  const data = await res.json()
  const scores = data?.attributeScores || {}

  const threshold = hasNonEn ? 0.6 : 0.7
  const score = (attr) => scores[attr]?.summaryScore?.value ?? 0

  if (score('TOXICITY') > threshold) return { approved: false, reason: 'Message contains inappropriate content' }
  if (score('INSULT') > threshold) return { approved: false, reason: 'Message contains insulting content' }
  if (score('THREAT') > threshold) return { approved: false, reason: 'Message contains threatening content' }
  if (score('IDENTITY_ATTACK') > threshold) return { approved: false, reason: 'Message contains discriminatory content' }
  if (score('PROFANITY') > threshold) return { approved: false, reason: 'Message contains profanity' }
  if (score('SEXUALLY_EXPLICIT') > threshold) return { approved: false, reason: 'Message contains explicit content' }

  return { approved: true }
}

// Main moderation entry point — same 3-step flow as Kotlin checkMessageContent()
async function moderateMessage(message) {
  if (!message.trim()) return { approved: false, reason: 'Message cannot be empty' }

  // Step 1 & 2: Local checks (fast, no network)
  if (localWordCheck(message)) {
    return { approved: false, reason: 'Message contains inappropriate content' }
  }

  // Step 3: Perspective API
  try {
    return await perspectiveCheck(message)
  } catch {
    // Fallback approve if API unavailable (mirrors Kotlin fallback)
    return { approved: true }
  }
}

// ─── Firebase Transactions ────────────────────────────────────────────────────
async function hitMiss(path, userId, type, teamData) {
  await runTransaction(ref(db, path), (data) => {
    if (!data) return data
    const hitUsers = data.hitUsers || {}
    const missUsers = data.missUsers || {}

    if (type === 'hit') {
      if (hitUsers[userId]) return data
      if (missUsers[userId]) {
        data.miss = Math.max(0, (data.miss || 0) - 1)
        delete missUsers[userId]
      }
      hitUsers[userId] = true
      data.hit = (data.hit || 0) + 1
    } else {
      if (missUsers[userId]) return data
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

  // Team stats update (preserved from original)
  if (teamData && teamData !== 'No Team') {
    const teamRef = ref(db, `teams/${teamData}`)
    const ts = await get(teamRef)
    const td = ts.val() || {}
    await update(teamRef, type === 'hit' ? { hits: (td.hits || 0) + 1 } : { misses: (td.misses || 0) + 1 })
  }
}

async function reactToItem(path, userId, reaction) {
  await runTransaction(ref(db, path), (data) => {
    if (!data) return data
    const reactionUsers = data.reactionUsers || {}
    const reactions = data.reactions || { fire: 0, laugh: 0, cry: 0, troll: 0 }
    const prev = reactionUsers[userId]

    if (prev) reactions[prev] = Math.max(0, (reactions[prev] || 0) - 1)

    if (prev === reaction) delete reactionUsers[userId]
    else {
      reactions[reaction] = (reactions[reaction] || 0) + 1
      reactionUsers[userId] = reaction
    }

    data.reactions = reactions
    data.reactionUsers = reactionUsers
    return data
  })
}

async function votePoll(pollId, userId, option) {
  await runTransaction(ref(db, `NoBallZone/polls/${pollId}`), (data) => {
    if (!data) return data
    const voters = data.voters || {}
    const options = data.options || {}
    const prev = voters[userId]

    if (prev === option) return data
    if (prev) options[prev] = Math.max(0, (options[prev] || 0) - 1)

    options[option] = (options[option] || 0) + 1
    voters[userId] = option

    data.voters = voters
    data.options = options
    return data
  })
}

// ─── Poll Create Modal — original UI untouched ───────────────────────────────
function PollModal({ user, userProfile, onClose }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [saving, setSaving] = useState(false)

  const addOption = () => { if (options.length < 6) setOptions(p => [...p, '']) }

  const create = async () => {
    const validOpts = options.filter(o => o.trim())
    if (!question.trim() || validOpts.length < 2) return
    setSaving(true)
    try {
      const pRef = push(ref(db, 'NoBallZone/polls'))
      const optMap = {}
      validOpts.forEach(o => { optMap[o.trim()] = 0 })
      await set(pRef, {
        id: pRef.key,
        senderId: user.uid,
        senderName: userProfile?.username || user.displayName || 'Anonymous',
        senderPhoto: userProfile?.photoURL || user.photoURL || null,
        team: userProfile?.iplTeam || 'No Team',
        question: question.trim(),
        options: optMap,
        voters: {},
        timestamp: Date.now(),
        hit: 0, miss: 0, commentCount: 0,
        reactions: { fire: 0, laugh: 0, cry: 0, troll: 0 },
      })
      onClose()
    } finally { setSaving(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="modal-title">📊 Create Poll</div>
        <div>
          <label className="form-label">Question</label>
          <input className="form-input" placeholder="Ask something…" value={question} onChange={e => setQuestion(e.target.value)} />
        </div>
        <label className="form-label">Options (min 2, max 6)</label>
        {options.map((opt, i) => (
          <input key={i} className="form-input" style={{ marginBottom: 8 }}
            placeholder={`Option ${i + 1}`} value={opt}
            onChange={e => { const o = [...options]; o[i] = e.target.value; setOptions(o) }}
          />
        ))}
        {options.length < 6 && (
          <button onClick={addOption} style={{ width: '100%', padding: '8px', background: 'transparent', color: 'var(--accent)', border: '1px dashed var(--accent)', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 600, marginBottom: 8, fontFamily: 'inherit' }}>
            + Add Option
          </button>
        )}
        <div className="modal-actions">
          <button className="modal-btn cancel" onClick={onClose}>Cancel</button>
          <button className="modal-btn confirm" onClick={create} disabled={saving}>
            {saving ? 'Creating…' : 'Create Poll'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Image Preview Modal — original UI untouched ─────────────────────────────
function ImageModal({ preview, caption, setCaption, onSend, onClose, uploading }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="modal-title">Send Image</div>
        <img src={preview} className="img-preview" alt="preview" />
        <input className="form-input" placeholder="Add a caption… (optional)" value={caption} onChange={e => setCaption(e.target.value)} />
        <div className="modal-actions">
          <button className="modal-btn cancel" onClick={onClose}>Cancel</button>
          <button className="modal-btn confirm" onClick={onSend} disabled={uploading}>
            {uploading ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Filter + Sort — original logic untouched ────────────────────────────────
function getFiltered(filter, msgs, polls) {
  const all = [...msgs, ...polls]

  if (filter === 'All') {
    return [...all].sort((a, b) => a.timestamp - b.timestamp)
  }
  if (filter === 'TopHits') {
    return [...all]
      .filter(m => (m.hit || 0) >= 1)
      .sort((a, b) => {
        const d = (b.hit || 0) - (a.hit || 0)
        return d !== 0 ? d : b.timestamp - a.timestamp
      })
  }
  if (filter === 'TopMiss') {
    return [...all]
      .filter(m => (m.miss || 0) >= 1)
      .sort((a, b) => {
        const d = (b.miss || 0) - (a.miss || 0)
        return d !== 0 ? d : b.timestamp - a.timestamp
      })
  }
  if (filter === 'Polls') {
    return [...polls].sort((a, b) => b.timestamp - a.timestamp)
  }
  return all
    .filter(m => m.team === filter)
    .sort((a, b) => b.timestamp - a.timestamp)
}

// ─── Main ChatPage ────────────────────────────────────────────────────────────
export default function ChatPage({ user, userProfile, onLoginRequired }) {
  const msgMapRef = useRef({})
  const pollMapRef = useRef({})

  const [msgs, setMsgs] = useState([])
  const [polls, setPolls] = useState([])
  const [filter, setFilter] = useState('All')

  // Pending new items (non-All filters) — shown as pill, no list flicker
  const [pendingCount, setPendingCount] = useState(0)
  const isFirstLoadRef = useRef(true)

  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [moderating, setModerating] = useState(false)
  const [moderationError, setModerationError] = useState(null)

  const [commentItem, setCommentItem] = useState(null)
  const [showPoll, setShowPoll] = useState(false)

  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [caption, setCaption] = useState('')
  const [uploading, setUploading] = useState(false)

  const fileRef = useRef()
  const bottomRef = useRef()

  // ── Firebase listeners ───────────────────────────────────────────────────
  useEffect(() => {
    const msgMap = msgMapRef.current
    const pollMap = pollMapRef.current
    isFirstLoadRef.current = true

    const syncMsgs = () => setMsgs(Object.values(msgMap))
    const syncPolls = () => setPolls(Object.values(pollMap))

    // For "All" (chat) mode: only load last PAGE_SIZE to avoid dumping entire history
    const chatQuery = query(
      ref(db, 'NoBallZone/chats'),
      orderByChild('timestamp'),
      limitToLast(PAGE_SIZE)
    )

    const unsubs = [
      onChildAdded(chatQuery, s => {
        msgMap[s.key] = { ...s.val(), id: s.key }
        syncMsgs()
        setModerationError(null)
        if (!isFirstLoadRef.current && filter !== 'All') {
          setPendingCount(p => p + 1)
        }
      }),
      onChildChanged(ref(db, 'NoBallZone/chats'), s => {
        msgMap[s.key] = { ...s.val(), id: s.key }; syncMsgs()
      }),
      onChildRemoved(ref(db, 'NoBallZone/chats'), s => {
        delete msgMap[s.key]; syncMsgs()
      }),
      onChildAdded(ref(db, 'NoBallZone/polls'), s => {
        pollMap[s.key] = { ...s.val(), id: s.key }; syncPolls()
      }),
      onChildChanged(ref(db, 'NoBallZone/polls'), s => {
        pollMap[s.key] = { ...s.val(), id: s.key }; syncPolls()
      }),
      onChildRemoved(ref(db, 'NoBallZone/polls'), s => {
        delete pollMap[s.key]; syncPolls()
      }),
    ]

    const t = setTimeout(() => { isFirstLoadRef.current = false }, 1500)

    return () => {
      unsubs.forEach(fn => fn())
      clearTimeout(t)
      Object.keys(msgMap).forEach(k => delete msgMap[k])
      Object.keys(pollMap).forEach(k => delete pollMap[k])
    }
  }, [])

  // ── Auto-scroll to bottom in "All" chat mode ─────────────────────────────
  useEffect(() => {
    if (filter === 'All') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [msgs, filter])

  const filtered = getFiltered(filter, msgs, polls)

  // ── Send text — runs moderation before posting ────────────────────────────
  const sendText = async () => {
    if (!user) { onLoginRequired(); return }
    if (!text.trim() || sending || moderating) return

    setModerating(true)
    setModerationError(null)

    try {
      // Step 1+2+3: local word check → Perspective API
      const result = await moderateMessage(text.trim())
      if (!result.approved) {
        setModerationError(result.reason)
        return
      }

      setSending(true)
      const r = push(ref(db, 'NoBallZone/chats'))
      await set(r, {
        id: r.key,
        senderId: user.uid,
        senderName: userProfile?.username || user.displayName || 'Anonymous',
        senderPhoto: userProfile?.photoURL || user.photoURL || null,
        team: userProfile?.iplTeam || 'No Team',
        message: text.trim(),
        timestamp: Date.now(),
        hit: 0, miss: 0, commentCount: 0,
        reactions: { fire: 0, laugh: 0, cry: 0, troll: 0 },
      })
      setText('')
    } finally {
      setModerating(false)
      setSending(false)
    }
  }

  // ── File select ───────────────────────────────────────────────────────────
  const handleFileSelect = (e) => {
    if (!user) { onLoginRequired(); return }
    const file = e.target.files[0]; if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  // ── Send image — no moderation needed (Vision API handles images) ─────────
  const sendImage = async () => {
    if (!imageFile || !user) return
    setUploading(true)
    try {
      const storRef = sRef(storage, `chat_images/${Date.now()}_${user.uid}.jpg`)
      await uploadBytes(storRef, imageFile)
      const url = await getDownloadURL(storRef)
      const r = push(ref(db, 'NoBallZone/chats'))
      await set(r, {
        id: r.key,
        senderId: user.uid,
        senderName: userProfile?.username || user.displayName || 'Anonymous',
        senderPhoto: userProfile?.photoURL || user.photoURL || null,
        team: userProfile?.iplTeam || 'No Team',
        message: caption.trim(),
        imageUrl: url,
        timestamp: Date.now(),
        hit: 0, miss: 0, commentCount: 0,
        reactions: { fire: 0, laugh: 0, cry: 0, troll: 0 },
      })
      setImageFile(null); setImagePreview(null); setCaption('')
    } finally { setUploading(false) }
  }

  // ── Interaction handlers ──────────────────────────────────────────────────
  const handleHit = useCallback((item) => {
    if (!user) { onLoginRequired(); return }
    const p = item.question ? `NoBallZone/polls/${item.id}` : `NoBallZone/chats/${item.id}`
    hitMiss(p, user.uid, 'hit', item.team)
  }, [user, onLoginRequired])

  const handleMiss = useCallback((item) => {
    if (!user) { onLoginRequired(); return }
    const p = item.question ? `NoBallZone/polls/${item.id}` : `NoBallZone/chats/${item.id}`
    hitMiss(p, user.uid, 'miss', item.team)
  }, [user, onLoginRequired])

  const handleReact = useCallback((item, reaction) => {
    if (!user) { onLoginRequired(); return }
    const p = item.question ? `NoBallZone/polls/${item.id}` : `NoBallZone/chats/${item.id}`
    reactToItem(p, user.uid, reaction)
  }, [user, onLoginRequired])

  const handleVotePoll = useCallback((pollId, option) => {
    if (!user) { onLoginRequired(); return }
    votePoll(pollId, user.uid, option)
  }, [user, onLoginRequired])

  // ── Original JSX — untouched ──────────────────────────────────────────────
  return (
    <>
      {/* ── Header ── */}
      <div className="header">
        <img
          src="/cricxone.png"
          alt="CricApp"
          className="header-logo-img"
          style={{ objectFit: 'contain' }}
        />
        <div className="header-right">
          {(userProfile?.photoURL || user?.photoURL) ? (
            <img
              src={userProfile?.photoURL || user?.photoURL}
              alt={userProfile?.username || 'You'}
              style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', cursor: 'pointer' }}
            />
          ) : (
            <Avatar name={userProfile?.username || '?'} size={32} team={userProfile?.iplTeam} />
          )}
        </div>
      </div>

      {/* ── Filter Chips ── */}
      <div className="chip-scroll">
        {CHIPS.map(c => (
          <div
            key={c}
            className={`chip ${filter === c ? 'active' : ''}`}
            onClick={() => { setFilter(c); setPendingCount(0) }}
          >
            {c === 'TopHits' ? '🏏 Top Hits' : c === 'TopMiss' ? '❌ Top Miss' : c}
          </div>
        ))}
      </div>

      {/* ── Message List ── */}
      <div className="page">

        {/* New messages pill — only shown in non-All filters */}
        {pendingCount > 0 && filter !== 'All' && (
          <div
            onClick={() => setPendingCount(0)}
            style={{
              position: 'fixed', top: 60, left: '50%', transform: 'translateX(-50%)',
              background: 'var(--accent, #4caf50)', color: '#fff',
              fontSize: 13, fontWeight: 600,
              padding: '7px 18px', borderRadius: 20,
              boxShadow: '0 3px 12px rgba(0,0,0,0.3)',
              cursor: 'pointer', zIndex: 999, whiteSpace: 'nowrap',
            }}
          >
            ↑ {pendingCount} new message{pendingCount > 1 ? 's' : ''} arrived
          </div>
        )}

        <div className="msg-list">
          {filtered.length === 0 ? (
            <div style={{ padding: '40px 0' }}>
              <div className="empty">
                <div className="empty-icon">💬</div>
                <div className="empty-text">No messages yet — be the first!</div>
              </div>
            </div>
          ) : (
            filtered.map(item => {
              const isMine = !!(user && item.senderId === user.uid)
              return (
                <MessageCard
                  key={item.id}
                  item={item}
                  user={user}
                  isMine={isMine}
                  onHit={handleHit}
                  onMiss={handleMiss}
                  onReact={handleReact}
                  onComment={setCommentItem}
                  onVotePoll={handleVotePoll}
                />
              )
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* ── Input Bar ── */}
      <div className="chat-input-area">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileSelect}
        />
        <button className="icon-btn"
          onClick={() => { if (!user) { onLoginRequired(); return } fileRef.current?.click() }}
          title="Send image">📷
        </button>
        <button className="icon-btn"
          onClick={() => { if (!user) { onLoginRequired(); return } setShowPoll(true) }}
          title="Create poll">📊
        </button>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <input
            className="chat-input"
            placeholder={user ? 'Type a message…' : 'Login to join the conversation'}
            value={text}
            onChange={e => { setText(e.target.value); setModerationError(null) }}
            onKeyDown={e => e.key === 'Enter' && sendText()}
            onClick={() => !user && onLoginRequired()}
            readOnly={!user}
          />
          {/* Moderation error shown inline above send button — no layout shift */}
          {moderationError && (
            <div style={{ fontSize: 11, color: 'var(--danger, #f55)', paddingLeft: 2 }}>
              🚫 {moderationError}
            </div>
          )}
        </div>
        <button
          className="send-btn"
          disabled={sending || moderating || !text.trim()}
          onClick={sendText}
        >
          {moderating
            ? <div className="spinner-sm" />
            : <svg viewBox="0 0 24 24" width="15" height="15" fill="#000"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>
          }
        </button>
      </div>

      {/* ── Modals ── */}
      {imagePreview && (
        <ImageModal
          preview={imagePreview}
          caption={caption}
          setCaption={setCaption}
          onSend={sendImage}
          uploading={uploading}
          onClose={() => { setImageFile(null); setImagePreview(null); setCaption('') }}
        />
      )}
      {showPoll && (
        <PollModal user={user} userProfile={userProfile} onClose={() => setShowPoll(false)} />
      )}
      {commentItem && (
        <CommentModal
          item={commentItem}
          user={user}
          userProfile={userProfile}
          onClose={() => setCommentItem(null)}
          onLoginRequired={onLoginRequired}
        />
      )}
    </>
  )
}