import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Sale } from '../../lib/supabase'

function formatINR(amount: number) {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalDistributors: 0,
    totalSales: 0,
    totalAmount: 0,
    totalPoints: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadStats() {
      const [profilesRes, salesRes, rewardsRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('sales').select('*'),
        supabase.from('rewards').select('total_points'),
      ])

      const totalPoints = (rewardsRes.data ?? []).reduce((sum: number, r: any) => sum + (r.total_points || 0), 0)
      const totalAmount = (salesRes.data ?? []).reduce((sum: number, s: Sale) => sum + Number(s.amount), 0)

      setStats({
        totalDistributors: profilesRes.count ?? 0,
        totalSales: salesRes.data?.length ?? 0,
        totalAmount: Number(totalAmount),
        totalPoints: Number(totalPoints),
      })
      setLoading(false)
    }

    loadStats()
  }, [])

  if (loading) {
    return <div className="page-loading"><div className="spinner" /></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h1>Admin Dashboard</h1>
      </div>

      <div className="stats-grid admin-stats-grid">
        <div className="stat-card stat-card--blue">
          <div className="stat-label">Active Distributors</div>
          <div className="stat-value">{stats.totalDistributors.toLocaleString()}</div>
          <div className="stat-sub">registered accounts</div>
        </div>
        <div className="stat-card stat-card--blue">
          <div className="stat-label">Total Sales</div>
          <div className="stat-value">{stats.totalSales.toLocaleString()}</div>
          <div className="stat-sub">transactions</div>
        </div>
        <div className="stat-card stat-card--amber">
          <div className="stat-label">Total Revenue</div>
          <div className="stat-value">{formatINR(stats.totalAmount)}</div>
          <div className="stat-sub">all time</div>
        </div>
        <div className="stat-card stat-card--amber">
          <div className="stat-label">Reward Points</div>
          <div className="stat-value">{stats.totalPoints.toLocaleString()}</div>
          <div className="stat-sub">distributed</div>
        </div>
      </div>

      <div className="admin-quick-links">
        <a href="/admin/distributors" className="quick-link">
          <span className="quick-link-icon">👥</span>
          <span>Manage Distributors</span>
        </a>
        <a href="/admin/sales" className="quick-link">
          <span className="quick-link-icon">💰</span>
          <span>View All Sales</span>
        </a>
        <a href="/admin/audit" className="quick-link">
          <span className="quick-link-icon">🔍</span>
          <span>Audit Log</span>
        </a>
      </div>
    </div>
  )
}
