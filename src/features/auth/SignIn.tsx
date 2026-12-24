import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

function plainError(err: { message?: string; status?: number }): string {
  const msg = (err.message ?? '').toLowerCase()
  if (err.status === 429 || msg.includes('rate limit') || msg.includes('too many')) {
    return 'Too many tries. Wait a few minutes and try again.'
  }
  if (msg.includes('invalid login credentials') || err.status === 400) {
    return "That email and password don't match. Check them and try again."
  }
  return 'Something went wrong. Check your connection and try again.'
}

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (err) setError(plainError(err))
      // On success the session hook picks up the new session.
    } catch {
      setError(plainError({}))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="signin-wrap">
      <div className="signin-card">
        <h1>Travel Planner</h1>
        <p className="muted">Sign in with your email and password.</p>
        <form onSubmit={onSubmit}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            className="field"
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            className="field"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="signin-actions">
            <button className="btn btn-primary" type="submit" disabled={busy || !email.trim() || !password}>
              Sign in
            </button>
          </div>
        </form>
        <p className="muted small">Forgot your password? Reset it in Supabase (see the setup checklist).</p>
      </div>
    </main>
  )
}
