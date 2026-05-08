import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { supabase } from './lib/supabase'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import SalesPage from './pages/SalesPage'
import RewardsPage from './pages/RewardsPage'
import ProfilePage from './pages/ProfilePage'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminDistributors from './pages/admin/AdminDistributors'
import AdminSales from './pages/admin/AdminSales'
import AdminAudit from './pages/admin/AdminAudit'
import AdminLayout from './components/AdminLayout'
import Layout from './components/Layout'

function ProtectedRoutes() {
  const { session, loading } = useAuth()
  if (loading) return <div className="page-loading"><div className="spinner" /></div>
  if (!session) return <Navigate to="/login" replace />
  return <Layout />
}

function AdminRoutes() {
  const { session, loading } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    if (!session) {
      setChecking(false)
      return
    }
    supabase.from('user_roles').select('role').eq('user_id', session.user.id).maybeSingle().then(({ data }) => {
      setIsAdmin(data?.role === 'admin')
      setChecking(false)
    })
  }, [session])

  if (loading || checking) return <div className="page-loading"><div className="spinner" /></div>
  if (!session || !isAdmin) return <Navigate to="/" replace />
  return <AdminLayout />
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <div className="page-loading"><div className="spinner" /></div>
  if (session) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route path="/admin" element={<AdminRoutes />}>
            <Route index element={<AdminDashboard />} />
            <Route path="distributors" element={<AdminDistributors />} />
            <Route path="sales" element={<AdminSales />} />
            <Route path="audit" element={<AdminAudit />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
