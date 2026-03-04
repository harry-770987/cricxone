// src/components/MessageCard.jsx
import { Avatar, TeamBadge } from './ui/index.jsx'
import { formatTime, REACTIONS } from '../utils/constants.js'

function Reactions({ reactions = {}, myReaction, onReact }) {
  return (
    <div className="reactions-row">
      {Object.entries(REACTIONS).map(([key, emoji]) => (
        <div
          key={key}
          className={`reaction-chip ${myReaction === key ? 'voted' : ''}`}
          onClick={() => onReact(key)}
        >
          <span>{emoji}</span>
          <span className="count">{reactions[key] || 0}</span>
        </div>
      ))}
    </div>
  )
}

function PollOptions({ options = {}, voters = {}, userId, onVote, pollId }) {
  const total = Object.values(options).reduce((a, b) => a + b, 0)
  const myVote = userId ? voters[userId] : null

  return (
    <div style={{ marginBottom: 8 }}>
      {Object.entries(options).map(([opt, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0
        return (
          <div key={opt} className="poll-option">
            <div
              className={`poll-bar ${myVote === opt ? 'voted' : ''}`}
              onClick={() => onVote && onVote(pollId, opt)}
            >
              <div className="poll-fill" style={{ width: `${pct}%` }} />
              <span className="poll-label">{opt}</span>
              <span className="poll-pct">{pct}%</span>
            </div>
          </div>
        )
      })}
      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
        {total} vote{total !== 1 ? 's' : ''}
      </div>
    </div>
  )
}

export default function MessageCard({
  item,
  user,
  onHit,
  onMiss,
  onReact,
  onComment,
  onVotePoll,
}) {
  const isPoll = !!item.question
  const myHit = item.hitUsers?.[user?.uid]
  const myMiss = item.missUsers?.[user?.uid]
  const myReaction = item.reactionUsers?.[user?.uid]

  return (
    <div className="msg-card">
      <div className="msg-header">
        <Avatar name={item.senderName} team={item.team} size={30} />
        <div className="msg-meta">
          <div className="msg-name">
            {item.senderName}
            <TeamBadge team={item.team} />
          </div>
          <div className="msg-time">{formatTime(item.timestamp)}</div>
        </div>
        {isPoll && <span className="poll-badge">POLL</span>}
      </div>

      {isPoll ? (
        <>
          <div className="msg-text" style={{ fontWeight: 600 }}>{item.question}</div>
          <PollOptions
            options={item.options}
            voters={item.voters || {}}
            userId={user?.uid}
            onVote={onVotePoll}
            pollId={item.id}
          />
        </>
      ) : (
        <>
          {item.message ? <div className="msg-text">{item.message}</div> : null}
          {item.imageUrl ? (
            <img className="msg-img" src={item.imageUrl} alt="attachment" loading="lazy" />
          ) : null}
        </>
      )}

      <div className="msg-actions">
        <button
          className={`action-btn hit ${myHit ? 'voted' : ''}`}
          onClick={() => onHit(item)}
        >
          🏏 {item.hit || 0}
        </button>
        <button
          className={`action-btn miss ${myMiss ? 'voted' : ''}`}
          onClick={() => onMiss(item)}
        >
          ❌ {item.miss || 0}
        </button>
        <button
          className="action-btn ml-auto"
          onClick={() => onComment(item)}
        >
          💬 {item.commentCount || 0}
        </button>
      </div>

      <Reactions
        reactions={item.reactions}
        myReaction={myReaction}
        onReact={(r) => onReact(item, r)}
      />
    </div>
  )
}
