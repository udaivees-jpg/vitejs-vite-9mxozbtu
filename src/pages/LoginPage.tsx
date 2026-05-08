import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { validateEmail, validatePhone, sanitizeInput, validateOTP } from '../lib/security'

type Mode = 'email-login' | 'email-register' | 'phone'
type PhoneStep = 'send' | 'verify'

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('email-login')

  // Email/Password
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [region, setRegion] = useState('')

  // Phone/OTP
  const [phoneInput, setPhoneInput] = useState('')
  const [otp, setOtp] = useState('')
  const [phoneStep, setPhoneStep] = useState<PhoneStep>('send')
  const [phoneError, setPhoneError] = useState('')
  const [phoneName, setPhoneName] = useState('')
  const [phoneRegion, setPhoneRegion] = useState('')

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (!validateEmail(email)) {
      setError('Invalid email address')
      setLoading(false)
      return
    }

    if (mode === 'email-login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    } else {
      if (password.length < 6) {
        setError('Password must be at least 6 characters')
        setLoading(false)
        return
      }

      const sanitizedName = sanitizeInput(fullName, 100)
      const sanitizedRegion = sanitizeInput(region, 100)

      if (sanitizedName.length < 2) {
        setError('Full name must be at least 2 characters')
        setLoading(false)
        return
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: sanitizedName } },
      })
      if (error) {
        setError(error.message)
      } else if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: sanitizedName,
          region: sanitizedRegion,
        })
      }
    }

    setLoading(false)
  }

  const handlePhoneSend = async (e: React.FormEvent) => {
    e.preventDefault()
    setPhoneError('')
    setLoading(true)

    if (!validatePhone(phoneInput)) {
      setPhoneError('Invalid phone number. Include country code (e.g., +91 for India)')
      setLoading(false)
      return
    }

    const sanitizedName = sanitizeInput(phoneName, 100)
    if (sanitizedName.length < 2) {
      setPhoneError('Full name must be at least 2 characters')
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signInWithOtp({
      phone: phoneInput,
    })

    if (error) {
      setPhoneError(error.message)
    } else {
      setPhoneStep('verify')
    }

    setLoading(false)
  }

  const handlePhoneVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setPhoneError('')
    setLoading(true)

    if (!validateOTP(otp)) {
      setPhoneError('Invalid OTP. Must be 6 digits')
      setLoading(false)
      return
    }

    const { data, error } = await supabase.auth.verifyOtp({
      phone: phoneInput,
      token: otp,
      type: 'sms',
    })

    if (error) {
      setPhoneError(error.message)
    } else if (data.user) {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle()

      const sanitizedName = sanitizeInput(phoneName, 100)
      const sanitizedRegion = sanitizeInput(phoneRegion, 100)

      if (!profile) {
        await supabase.from('profiles').insert({
          id: data.user.id,
          full_name: sanitizedName,
          phone: phoneInput,
          region: sanitizedRegion,
        })
      }
    }

    setLoading(false)
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-logo">
          <img src="/SUTTIND_logo.png" alt="Suttind Seeds" className="auth-logo-img" />
          <h1>Suttind Star Rewards</h1>
          <p>Your sales & rewards platform</p>
        </div>

        {mode !== 'phone' ? (
          <>
            <div className="auth-tabs">
              <button
                className={`auth-tab ${mode === 'email-login' ? 'active' : ''}`}
                onClick={() => { setMode('email-login'); setError('') }}
              >
                Sign In
              </button>
              <button
                className={`auth-tab ${mode === 'email-register' ? 'active' : ''}`}
                onClick={() => { setMode('email-register'); setError('') }}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="auth-form">
              {mode === 'email-register' && (
                <>
                  <div className="form-group">
                    <label>Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Region / Territory</label>
                    <input
                      type="text"
                      value={region}
                      onChange={e => setRegion(e.target.value)}
                      placeholder="e.g. Mumbai North"
                    />
                  </div>
                </>
              )}
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>

              {error && <div className="form-error">{error}</div>}

              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Please wait...' : mode === 'email-login' ? 'Sign In' : 'Create Account'}
              </button>

              <div className="auth-divider">or</div>

              <button type="button" onClick={() => { setMode('phone'); setPhoneStep('send'); setPhoneError('') }} className="btn-secondary">
                Sign in with Phone Number
              </button>
            </form>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => { setMode('email-login'); setPhoneStep('send'); setPhoneError('') }}
              className="auth-back-btn"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Back
            </button>

            <h2 className="auth-phone-title">Phone Number Login</h2>

            {phoneStep === 'send' ? (
              <form onSubmit={handlePhoneSend} className="auth-form">
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={e => setPhoneInput(e.target.value)}
                    placeholder="+91 98765 43210"
                    required
                  />
                  <span className="form-hint">Include country code (e.g. +91 for India)</span>
                </div>
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    value={phoneName}
                    onChange={e => setPhoneName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Region / Territory</label>
                  <input
                    type="text"
                    value={phoneRegion}
                    onChange={e => setPhoneRegion(e.target.value)}
                    placeholder="e.g. Mumbai North"
                  />
                </div>

                {phoneError && <div className="form-error">{phoneError}</div>}

                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? 'Sending OTP...' : 'Send OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePhoneVerify} className="auth-form">
                <div className="otp-info">
                  <p className="otp-desc">We sent a 6-digit code to</p>
                  <p className="otp-phone">{phoneInput}</p>
                </div>

                <div className="form-group">
                  <label>Enter OTP</label>
                  <input
                    type="text"
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    maxLength={6}
                    required
                  />
                </div>

                {phoneError && <div className="form-error">{phoneError}</div>}

                <button type="submit" className="btn-primary" disabled={loading || otp.length < 6}>
                  {loading ? 'Verifying...' : 'Verify & Sign In'}
                </button>

                <button
                  type="button"
                  onClick={() => setPhoneStep('send')}
                  className="btn-link"
                >
                  Didn't receive code? Send again
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}
