// src/pages/AuthPage.jsx
import { useState } from 'react'
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail
} from 'firebase/auth'
import { ref, set, get } from 'firebase/database'
import { auth, db } from '../firebase/config.js'
import { IPL_TEAMS } from '../utils/constants.js'

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z"/>
      <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z"/>
    </svg>
  )
}

export function SignInPage({ onSwitch, onSuccess }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState({ text: '', type: '' })

  const handleLogin = async () => {
    if (!email || !pass) { setMsg({ text: 'Please fill all fields', type: 'error' }); return }
    setMsg({ text: '', type: '' }); setLoading(true)
    try {
      await signInWithEmailAndPassword(auth, email, pass)
      onSuccess()
    } catch (e) {
      setMsg({ text: e.message.replace('Firebase: ', ''), type: 'error' })
    } finally { setLoading(false) }
  }

  const handleGoogle = async () => {
    setLoading(true)
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider())
      const u = result.user
      const snap = await get(ref(db, `Users/${u.uid}`))
      if (!snap.exists()) {
        await set(ref(db, `Users/${u.uid}`), {
          username: u.displayName || 'CricFan',
          email: u.email,
          profilePhoto: u.photoURL || '',
          iplTeam: 'No Team',
          hits: 0, misses: 0,
        })
      }
      onSuccess()
    } catch (e) {
      setMsg({ text: e.message.replace('Firebase: ', ''), type: 'error' })
    } finally { setLoading(false) }
  }

  const handleForgot = async () => {
    if (!email) { setMsg({ text: 'Enter your email first', type: 'error' }); return }
    try {
      await sendPasswordResetEmail(auth, email)
      setMsg({ text: 'Reset email sent! Check your inbox.', type: 'success' })
    } catch (e) {
      setMsg({ text: e.message.replace('Firebase: ', ''), type: 'error' })
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-inner">
        <div className="auth-logo">CricApp</div>
        <div className="auth-sub">Your Cricket Community 🏏</div>
        <div className="auth-card">
          <div className="auth-title">Welcome back</div>
          {msg.text && <div className={`err-text ${msg.type}`}>{msg.text}</div>}

          <div className="form-field">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" placeholder="••••••••"
              value={pass} onChange={e => setPass(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()} />
          </div>

          <div style={{ textAlign: 'right', marginBottom: 10 }}>
            <span style={{ fontSize: 11.5, color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}
              onClick={handleForgot}>
              Forgot Password?
            </span>
          </div>

          <button className="primary-btn" onClick={handleLogin} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In'}
          </button>

          <div className="divider">
            <div className="divider-line" />
            <div className="divider-text">OR</div>
            <div className="divider-line" />
          </div>

          <button className="google-btn" onClick={handleGoogle} disabled={loading}>
            <GoogleIcon />
            Continue with Google
          </button>

          <div className="auth-switch">
            Don't have an account?{' '}
            <span onClick={onSwitch}>Sign Up</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SignUpPage({ onSwitch, onSuccess }) {
  const [form, setForm] = useState({ username: '', email: '', pass: '', confirm: '', team: 'CSK', country: '' })
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  const f = key => e => setForm(p => ({ ...p, [key]: e.target.value }))

  const handleSignUp = async () => {
    setErr('')
    if (!form.username || !form.email || !form.pass) { setErr('Please fill all required fields'); return }
    if (form.pass !== form.confirm) { setErr('Passwords do not match'); return }
    if (form.pass.length < 6) { setErr('Password must be at least 6 characters'); return }
    setLoading(true)
    try {
      const cred = await createUserWithEmailAndPassword(auth, form.email, form.pass)
      await set(ref(db, `Users/${cred.user.uid}`), {
        username: form.username.trim(),
        email: form.email,
        iplTeam: form.team,
        country: form.country,
        profilePhoto: '',
        hits: 0, misses: 0,
      })
      onSuccess()
    } catch (e) {
      setErr(e.message.replace('Firebase: ', ''))
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-shell" style={{ alignItems: 'flex-start', paddingTop: 40 }}>
      <div className="auth-inner">
        <div className="auth-logo">CricApp</div>
        <div className="auth-sub">Join the cricket community! 🏆</div>
        <div className="auth-card">
          <div className="auth-title">Create Account</div>
          {err && <div className="err-text error">{err}</div>}

          <div className="form-field">
            <label className="form-label">Username *</label>
            <input className="form-input" placeholder="CricFan123" value={form.username} onChange={f('username')} />
          </div>
          <div className="form-field">
            <label className="form-label">Email *</label>
            <input className="form-input" type="email" placeholder="you@example.com" value={form.email} onChange={f('email')} />
          </div>
          <div className="form-field">
            <label className="form-label">Password *</label>
            <input className="form-input" type="password" placeholder="Min 6 characters" value={form.pass} onChange={f('pass')} />
          </div>
          <div className="form-field">
            <label className="form-label">Confirm Password *</label>
            <input className="form-input" type="password" placeholder="Repeat password" value={form.confirm} onChange={f('confirm')} onKeyDown={e => e.key === 'Enter' && handleSignUp()} />
          </div>
          <div className="form-field">
            <label className="form-label">Favourite IPL Team</label>
            <select className="form-input" value={form.team} onChange={f('team')}>
              {IPL_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Country</label>
            <input className="form-input" placeholder="India" value={form.country} onChange={f('country')} />
          </div>

          <button className="primary-btn" onClick={handleSignUp} disabled={loading}>
            {loading ? 'Creating Account…' : 'Create Account'}
          </button>

          <div className="auth-switch">
            Already have an account?{' '}
            <span onClick={onSwitch}>Sign In</span>
          </div>
        </div>
      </div>
    </div>
  )
}
