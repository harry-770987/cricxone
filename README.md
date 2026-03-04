# CricApp — Web Version

Cricket community app with real-time chat, memes, leaderboard, and live match scores.

## Project Structure

```
cricapp/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx                  ← Entry point
    ├── App.jsx                   ← Root: layout, navigation, routing
    ├── firebase/
    │   └── config.js             ← 🔑 PUT YOUR FIREBASE CONFIG HERE
    ├── hooks/
    │   └── useAuth.js            ← Auth + user profile hooks
    ├── styles/
    │   └── global.css            ← All CSS (responsive, mobile + desktop)
    ├── utils/
    │   └── constants.js          ← Teams, colors, formatters
    ├── components/
    │   ├── ui/index.jsx          ← Avatar, TeamBadge, Spinner, Empty
    │   ├── MessageCard.jsx       ← Chat/poll message card
    │   └── CommentModal.jsx      ← Comments bottom sheet
    └── pages/
        ├── AuthPage.jsx          ← SignIn + SignUp
        ├── HomePage.jsx          ← CricShots, Live, Upcoming tabs
        ├── ChatPage.jsx          ← NoBallZone chat + polls
        ├── LeaderboardPage.jsx   ← Hits/Miss leaderboard with podium
        ├── MemePage.jsx          ← Meme feed + upload
        └── ProfilePage.jsx       ← User profile + activity
```

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Add your Firebase config
Open `src/firebase/config.js` and replace the placeholder values:

```js
const firebaseConfig = {
  apiKey: "YOUR_ACTUAL_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project-default-rtdb.firebaseio.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123:web:abc"
}
```

Find these values at: **Firebase Console → Project Settings → Your Apps → SDK setup**

### 3. Enable Firebase services
In your Firebase Console, enable:
- ✅ Authentication (Email/Password + Google)
- ✅ Realtime Database
- ✅ Firestore
- ✅ Storage

### 4. Run locally
```bash
npm run dev
```
Open http://localhost:5173

### 5. Build for production
```bash
npm run build
```

### 6. Deploy (Vercel — free)
```bash
npx vercel --prod
```

## Responsive Design

| Screen | Layout |
|--------|--------|
| Mobile (< 768px) | App-like: bottom nav, full-width content |
| Tablet (768px+)  | Sidebar navigation, centered content panel |
| Desktop (1200px+) | Sidebar + right info panel |

## Firebase Database Structure

```
Users/{uid}/
  username, email, iplTeam, profilePhoto, hits, misses

NoBallZone/
  chats/{id}/    → Chat messages
  polls/{id}/    → Polls
  memes/{id}/    → Meme images

teams/{teamName}/
  name, logoUrl, hits, misses

liveMatches/{id}/
  team1, team2, score1, score2, venue, status

upcomingMatches/{id}/
  team1, team2, venue, matchTime

Firestore:
  videos/{id}/       → thumbnailUrl, videoUrl, title, timestamp
  NewsPosts/{id}/    → title, imageUrl, newsContent, timestamp, views
```
