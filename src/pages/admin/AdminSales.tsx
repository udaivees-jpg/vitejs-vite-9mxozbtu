import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Sale } from '../../lib/supabase'

function formatINR(amount: number) {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

interface SaleWithDistributor extends Sale {
  distributor_name?: string
}

export default function AdminSales() {
  const [sales, setSales] = useState<SaleWithDistributor[]>([])
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState<'recent' | 'amount'>('recent')

  useEffect(() => {
    async function load() {
      const [salesRes, profilesRes] = await Promise.all([
        supabase.from('sales').select('*').order('sale_date', { ascending: false }).limit(100),
        supabase.from('profiles').select('id, full_name'),
      ])

      const profiles: { [key: string]: string } = {}
      profilesRes.data?.forEach(p => { profiles[p.id] = p.full_name })

      const enriched = (salesRes.data ?? []).map(s => ({
        ...s,
        distributor_name: profiles[s.distributor_id] || 'Unknown',
      }))

      setSales(enriched)
      setLoading(false)
    }

    load()
  }, [])

  const sorted = [...sales].sort((a, b) => {
    if (sortBy === 'recent') return new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime()
    return Number(b.amount) - Number(a.amount)
  })

  const totalAmount = sales.reduce((sum, s) => sum + Number(s.amount), 0)

  if (loading) {
    return <div className="page-loading"><div className="spinner" /></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h1>All Sales</h1>
      </div>

      <div className="admin-summary">
        <div className="summary-item">
          <span className="summary-label">Total Transactions:</span>
          <span className="summary-value">{sales.length.toLocaleString()}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Total Amount:</span>
          <span className="summary-value">{formatINR(totalAmount)}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Average Sale:</span>
          <span className="summary-value">{formatINR(totalAmount / sales.length || 0)}</span>
        </div>
      </div>

      <div className="sort-controls">
        <label>Sort by:</label>
        <select value={sortBy} onChange={e => setSortBy(e.target.value as 'recent' | 'amount')}>
          <option value="recent">Most Recent</option>
          <option value="amount">Highest Amount</option>
        </select>
      </div>

      <div className="table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Distributor</th>
              <th>Amount</th>
              <th>Points Earned</th>
              <th>Description</th>
              <th>Date</th>
              <th>Recorded</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr><td colSpan={6} className="empty-cell">No sales found</td></tr>
            ) : (
              sorted.map(s => (
                <tr key={s.id}>
                  <td className="cell-name">{s.distributor_name}</td>
                  <td className="cell-amount">{formatINR(Number(s.amount))}</td>
                  <td className="cell-points">{Math.floor(Number(s.amount) / 1000)} pts</td>
                  <td className="cell-desc">{s.description || '—'}</td>
                  <td className="cell-date">{new Date(s.sale_date).toLocaleDateString('en-IN')}</td>
                  <td className="cell-date">{new Date(s.created_at).toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
