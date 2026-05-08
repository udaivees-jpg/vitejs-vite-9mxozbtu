import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Profile } from '../../lib/supabase'

export default function AdminDistributors() {
  const [distributors, setDistributors] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all')

  const fetchDistributors = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
    setDistributors(data ?? [])
    setLoading(false)
  }

  useEffect(() => { fetchDistributors() }, [])

  const handleToggleActive = async (id: string, currentState: boolean) => {
    setUpdating(id)
    await supabase.from('profiles').update({ is_active: !currentState }).eq('id', id)
    await fetchDistributors()
    setUpdating(null)
  }

  const filtered = distributors.filter(d => {
    if (filter === 'active') return d.is_active
    if (filter === 'inactive') return !d.is_active
    return true
  })

  if (loading) {
    return <div className="page-loading"><div className="spinner" /></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h1>Distributors</h1>
      </div>

      <div className="filter-tabs">
        {(['all', 'active', 'inactive'] as const).map(f => (
          <button key={f} className={`filter-tab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Inactive'}
          </button>
        ))}
      </div>

      <div className="table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Region</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="empty-cell">No distributors found</td></tr>
            ) : (
              filtered.map(d => (
                <tr key={d.id}>
                  <td className="cell-name">{d.full_name || '—'}</td>
                  <td className="cell-email">{d.id}</td>
                  <td className="cell-phone">{d.phone || '—'}</td>
                  <td className="cell-region">{d.region || '—'}</td>
                  <td>
                    <span className={`badge ${d.is_active ? 'badge-green' : 'badge-red'}`}>
                      {d.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="cell-date">{new Date(d.created_at).toLocaleDateString('en-IN')}</td>
                  <td>
                    <button
                      onClick={() => handleToggleActive(d.id, d.is_active ?? true)}
                      disabled={updating === d.id}
                      className="btn-sm btn-toggle"
                    >
                      {updating === d.id ? 'Updating...' : d.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
