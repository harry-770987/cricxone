// src/utils/constants.js

export const IPL_TEAMS = ['CSK','MI','DC','GT','KKR','LSG','RCB','PBKS','RR','SRH']

export const TEAM_COLORS = {
  CSK: '#F9CD05', MI: '#004BA0', DC: '#004C93', GT: '#1C1C1C',
  KKR: '#3A225D', LSG: '#A72056', RCB: '#EC1C24', PBKS: '#ED1B24',
  RR: '#254AA5', SRH: '#F7A721', 'No Team': '#555555'
}

export const REACTIONS = {
  fire: '🔥',
  laugh: '😂',
  cry: '😭',
  troll: '🤡'
}

export const formatTime = (ts) => {
  if (!ts) return ''
  const d = new Date(ts)
  const now = new Date()
  const diff = now - d
  if (diff < 60000) return 'just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export const formatCount = (n = 0) => {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return n.toString()
}

export const getTeamColor = (team) => TEAM_COLORS[team] || '#555555'
