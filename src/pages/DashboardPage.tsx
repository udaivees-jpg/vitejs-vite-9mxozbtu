import { useEffect, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Profile, Sale, Rewards } from '../lib/supabase'

type MonthlySale = { month: string; total: number }

function formatINR(amount: number) {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rewards, setRewards] = useState<Rewards | null>(null)
  const [recentSales, setRecentSales] = useState<Sale[]>([])
  const [monthlyData, setMonthlyData] = useState<MonthlySale[]>([])
  const [totalSales, setTotalSales] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return

    async function load() {
      const [profileRes, rewardsRes, salesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user!.id).maybeSingle(),
        supabase.from('rewards').select('*').eq('distributor_id', user!.id).maybeSingle(),
        supabase.from('sales').select('*').eq('distributor_id', user!.id).order('sale_date', { ascending: false }),
      ])

      setProfile(profileRes.data)
      setRewards(rewardsRes.data)

      const allSales: Sale[] = salesRes.data ?? []
      setRecentSales(allSales.slice(0, 5))
      setTotalSales(allSales.reduce((sum, s) => sum + Number(s.amount), 0))

      // Build last 6 months chart data
      const now = new Date()
      const months: MonthlySale[] = []
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const key = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
        const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10)
        const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10)
        const total = allSales
          .filter(s => s.sale_date >= monthStart && s.sale_date <= monthEnd)
          .reduce((sum, s) => sum + Number(s.amount), 0)
        months.push({ month: key, total })
      }
      setMonthlyData(months)
      setLoading(false)
    }

    load()
  }, [user])

  const availablePoints = (rewards?.total_points ?? 0) - (rewards?.redeemed_points ?? 0)

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>Welcome back</h2>
          <p className="greeting-name">{profile?.full_name || user?.email}</p>
        </div>
        {profile?.region && <span className="region-badge">{profile.region}</span>}
      </div>

      <div className="stats-grid">
        <div className="stat-card stat-card--blue">
          <div className="stat-label">Total Sales</div>
          <div className="stat-value">{formatINR(totalSales)}</div>
          <div className="stat-sub">{recentSales.length} transactions</div>
        </div>
        <div className="stat-card stat-card--amber">
          <div className="stat-label">Reward Points</div>
          <div className="stat-value">{availablePoints.toLocaleString()}</div>
          <div className="stat-sub">Available to redeem</div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Sales — Last 6 Months</h3>
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={monthlyData} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => '₹' + (v >= 1000 ? (v / 1000) + 'k' : v)} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={48} />
              <Tooltip formatter={(v) => [formatINR(Number(v ?? 0)), 'Sales']} contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
              <Area type="monotone" dataKey="total" stroke="#2563eb" strokeWidth={2} fill="url(#salesGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Recent Sales</h3>
        {recentSales.length === 0 ? (
          <p className="empty-text">No sales recorded yet.</p>
        ) : (
          <ul className="sale-list">
            {recentSales.map(sale => (
              <li key={sale.id} className="sale-item">
                <div className="sale-info">
                  <span className="sale-desc">{sale.description || 'Sale'}</span>
                  <span className="sale-date">{new Date(sale.sale_date).toLocaleDateString('en-IN')}</span>
                </div>
                <div className="sale-right">
                  <span className="sale-amount">{formatINR(Number(sale.amount))}</span>
                  <span className="sale-pts">+{Math.floor(Number(sale.amount) / 1000)} pts</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
