// src/hooks/useAuth.js
import { useState, useEffect } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { ref, onValue, off } from 'firebase/database'
import { auth, db } from '../firebase/config'

export function useAuth() {
  const [user, setUser] = useState(undefined) // undefined = loading
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => setUser(u ?? null))
    return unsub
  }, [])
  return { user, loading: user === undefined }
}

export function useUserProfile(uid) {
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    if (!uid) { setProfile(null); return }
    const r = ref(db, `Users/${uid}`)
    const unsub = onValue(r, snap => setProfile(snap.val()))
    return () => off(r, 'value', unsub)
  }, [uid])
  return profile
}
