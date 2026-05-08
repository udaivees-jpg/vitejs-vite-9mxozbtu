import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { validateSaleData, sanitizeInput } from '../lib/security'
import type { Sale } from '../lib/supabase'

function formatINR(amount: number) {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

export default function SalesPage() {
  const { user } = useAuth()
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'month' | 'week'>('all')

  const fetchSales = async () => {
    if (!user) return
    const { data } = await supabase
      .from('sales')
      .select('*')
      .eq('distributor_id', user.id)
      .order('sale_date', { ascending: false })
    setSales(data ?? [])
    setLoading(false)
  }

  useEffect(() => { fetchSales() }, [user])

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError('')
    setSubmitting(true)

    const sanitizedDescription = sanitizeInput(description, 500)
    const saleData = {
      amount: parseFloat(amount),
      description: sanitizedDescription,
      sale_date: saleDate,
    }

    if (!validateSaleData(saleData)) {
      setError('Invalid sale data. Please check the amount and date.')
      setSubmitting(false)
      return
    }

    const { error } = await supabase.from('sales').insert({
      distributor_id: user.id,
      ...saleData,
    })

    if (error) {
      setError(error.message)
    } else {
      setShowForm(false)
      setAmount('')
      setDescription('')
      setSaleDate(new Date().toISOString().slice(0, 10))
      await fetchSales()
    }
    setSubmitting(false)
  }

  const filtered = sales.filter(s => {
    if (filter === 'all') return true
    const now = new Date()
    const d = new Date(s.sale_date)
    if (filter === 'month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }
    const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7)
    return d >= weekAgo
  })

  const filteredTotal = filtered.reduce((sum, s) => sum + Number(s.amount), 0)

  return (
    <div className="page">
      <div className="page-header">
        <h2>My Sales</h2>
        <button className="btn-icon-add" onClick={() => setShowForm(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
            <path d="M12 5v14M5 12h14" strokeLinecap="round"/>
          </svg>
          Add Sale
        </button>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Record New Sale</h3>
              <button className="modal-close" onClick={() => setShowForm(false)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round"/>
                </svg>
              </button>
            </div>
            <form onSubmit={handleAddSale} className="auth-form">
              <div className="form-group">
                <label>Amount (₹)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="e.g. 15000"
                  required
                  min="1"
                  step="0.01"
                />
                {amount && parseFloat(amount) >= 1000 && (
                  <span className="points-hint">
                    +{Math.floor(parseFloat(amount) / 1000)} reward points
                  </span>
                )}
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Product name or order ID"
                />
              </div>
              <div className="form-group">
                <label>Sale Date</label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={e => setSaleDate(e.target.value)}
                  required
                />
              </div>
              {error && <div className="form-error">{error}</div>}
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : 'Record Sale'}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="filter-tabs">
        {(['all', 'month', 'week'] as const).map(f => (
          <button key={f} className={`filter-tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All Time' : f === 'month' ? 'This Month' : 'This Week'}
          </button>
        ))}
      </div>

      <div className="summary-bar">
        <span className="summary-label">{filtered.length} sales</span>
        <span className="summary-total">{formatINR(filteredTotal)}</span>
      </div>

      {loading ? (
        <div className="page-loading"><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
            <path d="M9 7H6a2 2 0 00-2 2v9a2 2 0 002 2h12a2 2 0 002-2V9a2 2 0 00-2-2h-3M9 7a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2"/>
          </svg>
          <p>No sales found for this period.</p>
          <button className="btn-primary" onClick={() => setShowForm(true)}>Record First Sale</button>
        </div>
      ) : (
        <ul className="sale-list sale-list--full">
          {filtered.map(sale => (
            <li key={sale.id} className="sale-item sale-item--full">
              <div className="sale-badge">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/>
                </svg>
              </div>
              <div className="sale-info">
                <span className="sale-desc">{sale.description || 'Sale'}</span>
                <span className="sale-date">{new Date(sale.sale_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <div className="sale-right">
                <span className="sale-amount">{formatINR(Number(sale.amount))}</span>
                {Math.floor(Number(sale.amount) / 1000) > 0 && (
                  <span className="sale-pts">+{Math.floor(Number(sale.amount) / 1000)} pts</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
