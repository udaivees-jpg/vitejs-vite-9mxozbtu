import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { validateProfileData, validatePhone, sanitizeInput } from '../lib/security'
import type { Profile } from '../lib/supabase'

export default function ProfilePage() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [region, setRegion] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setProfile(data)
        setFullName(data.full_name)
        setPhone(data.phone)
        setRegion(data.region)
      }
    })
  }, [user])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    setError('')
    const sanitizedName = sanitizeInput(fullName, 100)
    const sanitizedRegion = sanitizeInput(region, 100)

    const profileData = {
      full_name: sanitizedName,
      phone: phone || '',
      region: sanitizedRegion,
    }

    if (!validateProfileData(profileData)) {
      setError('Invalid profile data. Check name and phone format.')
      return
    }

    if (phone && !validatePhone(phone)) {
      setError('Invalid phone number format. Include country code (e.g., +91).')
      return
    }

    setSaving(true)
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      ...profileData,
    })

    if (error) {
      setError(error.message)
    } else {
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
    setSaving(false)
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Profile</h2>
      </div>

      <div className="profile-avatar">
        <div className="avatar-circle">
          {(fullName || user?.email || '?')[0].toUpperCase()}
        </div>
        <div>
          <div className="avatar-name">{fullName || 'Distributor'}</div>
          <div className="avatar-email">{user?.email}</div>
        </div>
      </div>

      {profile?.distributor_code && (
        <div className="distributor-code-card">
          <span className="distributor-code-label">Distributor Code</span>
          <span className="distributor-code-value">{profile.distributor_code}</span>
        </div>
      )}

      <div className="card">
        <h3 className="card-title">Edit Details</h3>
        <form onSubmit={handleSave} className="auth-form">
          <div className="form-group">
            <label>Full Name</label>
            <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" required maxLength={100} />
          </div>
          <div className="form-group">
            <label>Phone Number</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" maxLength={20} />
          </div>
          <div className="form-group">
            <label>Region / Territory</label>
            <input type="text" value={region} onChange={e => setRegion(e.target.value)} placeholder="e.g. Mumbai North" maxLength={100} />
          </div>
          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
          </button>
        </form>
      </div>

      <button className="btn-signout" onClick={signOut}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        Sign Out
      </button>
    </div>
  )
}
