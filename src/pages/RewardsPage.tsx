import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Rewards, RewardTransaction } from '../lib/supabase'

const TIERS = [
  { name: 'Bronze', min: 0, max: 499, color: '#b45309', bg: '#fef3c7' },
  { name: 'Silver', min: 500, max: 1999, color: '#6b7280', bg: '#f3f4f6' },
  { name: 'Gold', min: 2000, max: 4999, color: '#d97706', bg: '#fffbeb' },
  { name: 'Platinum', min: 5000, max: Infinity, color: '#0ea5e9', bg: '#e0f2fe' },
]

function getTier(points: number) {
  return TIERS.find(t => points >= t.min && points <= t.max) ?? TIERS[0]
}

function getNextTier(points: number) {
  const idx = TIERS.findIndex(t => points >= t.min && points <= t.max)
  return idx < TIERS.length - 1 ? TIERS[idx + 1] : null
}

export default function RewardsPage() {
  const { user } = useAuth()
  const [rewards, setRewards] = useState<Rewards | null>(null)
  const [transactions, setTransactions] = useState<RewardTransaction[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    async function load() {
      const [rewardsRes, txRes] = await Promise.all([
        supabase.from('rewards').select('*').eq('distributor_id', user!.id).maybeSingle(),
        supabase.from('reward_transactions').select('*').eq('distributor_id', user!.id).order('created_at', { ascending: false }).limit(30),
      ])
      setRewards(rewardsRes.data)
      setTransactions(txRes.data ?? [])
      setLoading(false)
    }
    load()
  }, [user])

  const total = rewards?.total_points ?? 0
  const redeemed = rewards?.redeemed_points ?? 0
  const available = total - redeemed
  const tier = getTier(total)
  const nextTier = getNextTier(total)
  const progress = nextTier ? Math.min(100, ((total - tier.min) / (nextTier.min - tier.min)) * 100) : 100

  if (loading) {
    return <div className="page-loading"><div className="spinner" /></div>
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Rewards</h2>
      </div>

      <div className="rewards-hero">
        <div className="tier-badge" style={{ background: tier.bg, color: tier.color }}>
          <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
          {tier.name}
        </div>
        <div className="points-display">
          <span className="points-big">{available.toLocaleString()}</span>
          <span className="points-label">Available Points</span>
        </div>
        <div className="points-meta">
          <span>Total earned: <strong>{total.toLocaleString()}</strong></span>
          <span>Redeemed: <strong>{redeemed.toLocaleString()}</strong></span>
        </div>

        {nextTier && (
          <div className="tier-progress">
            <div className="tier-progress-labels">
              <span>{tier.name}</span>
              <span>{nextTier.name} at {nextTier.min.toLocaleString()} pts</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%`, background: tier.color }} />
            </div>
            <div className="tier-progress-hint">
              {(nextTier.min - total).toLocaleString()} more points to reach {nextTier.name}
            </div>
          </div>
        )}
        {!nextTier && (
          <div className="tier-max">You have reached the highest tier!</div>
        )}
      </div>

      <div className="card">
        <h3 className="card-title">How Points Work</h3>
        <ul className="points-rules">
          <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Earn <strong>1 point</strong> for every <strong>₹1,000</strong> in sales
          </li>
          <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Points are awarded automatically on every sale
          </li>
          <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Higher tiers unlock exclusive benefits
          </li>
        </ul>

        <div className="tier-table">
          {TIERS.map(t => (
            <div key={t.name} className={`tier-row ${tier.name === t.name ? 'tier-row--active' : ''}`}>
              <div className="tier-name" style={{ color: t.color }}>{t.name}</div>
              <div className="tier-range">
                {t.max === Infinity ? `${t.min.toLocaleString()}+ pts` : `${t.min.toLocaleString()} – ${t.max.toLocaleString()} pts`}
              </div>
              {tier.name === t.name && <span className="tier-current-badge">Current</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Points History</h3>
        {transactions.length === 0 ? (
          <p className="empty-text">No transactions yet. Start selling to earn points!</p>
        ) : (
          <ul className="tx-list">
            {transactions.map(tx => (
              <li key={tx.id} className="tx-item">
                <div className="tx-dot" style={{ background: tx.points > 0 ? '#16a34a' : '#dc2626' }} />
                <div className="tx-info">
                  <span className="tx-reason">{tx.reason}</span>
                  <span className="tx-date">{new Date(tx.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
                <span className={`tx-points ${tx.points > 0 ? 'tx-points--earn' : 'tx-points--redeem'}`}>
                  {tx.points > 0 ? '+' : ''}{tx.points} pts
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
