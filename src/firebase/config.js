// src/firebase/config.js
// ⚠️  Replace these values with your actual Firebase project config
// Firebase Console → Project Settings → Your Apps → SDK setup and configuration

import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: "AIzaSyAfSgTxoHW02ddG_KmvQBhej-68oZwFfBA",
  authDomain: "cric-2025.firebaseapp.com",
  databaseURL: "https://cric-2025-default-rtdb.firebaseio.com",
  projectId: "cric-2025",
  storageBucket: "cric-2025.firebasestorage.app",
  messagingSenderId: "306579398215",
  appId: "1:306579398215:web:1c72ef4292420c7e2b9b62",
  measurementId: "G-YT25EP520T"
};

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getDatabase(app)
export const firestore = getFirestore(app)
export const storage = getStorage(app)
export default app
