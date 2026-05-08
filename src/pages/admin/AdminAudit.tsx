import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

interface AuditLog {
  id: string
  user_id: string
  action: string
  resource_type: string
  resource_id: string | null
  changes: any
  created_at: string
}

export default function AdminAudit() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [filterAction, setFilterAction] = useState('')

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200)
      setLogs(data ?? [])
      setLoading(false)
    }

    load()
  }, [])

  const actions = [...new Set(logs.map(l => l.action))].sort()
  const filtered = filterAction ? logs.filter(l => l.action === filterAction) : logs

  if (loading) {
    return <div className="page-loading"><div className="spinner" /></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h1>Audit Log</h1>
        <p className="text-muted">All system actions and changes</p>
      </div>

      <div className="filter-controls">
        <label>Filter by action:</label>
        <select value={filterAction} onChange={e => setFilterAction(e.target.value)}>
          <option value="">All Actions</option>
          {actions.map(a => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <span className="filter-count">{filtered.length} entries</span>
      </div>

      <div className="table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Action</th>
              <th>Resource</th>
              <th>User ID</th>
              <th>Changes</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="empty-cell">No audit logs found</td></tr>
            ) : (
              filtered.map(log => (
                <tr key={log.id}>
                  <td className="cell-action">
                    <span className={`badge badge-${getActionColor(log.action)}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="cell-resource">
                    {log.resource_type}
                    {log.resource_id && <span className="resource-id"> #{log.resource_id.slice(0, 8)}</span>}
                  </td>
                  <td className="cell-userid">{log.user_id?.slice(0, 8)}...</td>
                  <td className="cell-changes">
                    {log.changes ? (
                      <details className="details-inline">
                        <summary>View</summary>
                        <pre className="json-view">{JSON.stringify(log.changes, null, 2)}</pre>
                      </details>
                    ) : '—'}
                  </td>
                  <td className="cell-date">{new Date(log.created_at).toLocaleString('en-IN')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function getActionColor(action: string): string {
  if (action.includes('create')) return 'green'
  if (action.includes('update')) return 'blue'
  if (action.includes('delete')) return 'red'
  if (action.includes('redeem')) return 'amber'
  return 'gray'
}
