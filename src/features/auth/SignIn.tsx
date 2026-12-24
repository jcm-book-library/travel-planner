import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

const RESEND_SECONDS = 60

function plainError(err: { message?: string; status?: number; code?: string }, step: 'email' | 'code'): string {
  const msg = (err.message ?? '').toLowerCase()
  if (err.status === 429 || msg.includes('rate limit') || msg.includes('too many')) {
    return 'Too many codes sent. Wait a few minutes and try again.'
  }
  if (step === 'email' && (msg.includes('signups not allowed') || msg.includes('user not found') || err.code === 'otp_disabled')) {
    return "There's no account for that email. Ask the owner to add you."
  }
  if (step === 'code' && (msg.includes('expired') || msg.includes('invalid') || err.code === 'otp_expired')) {
    return "That code didn't work. Check it, or send a new one."
  }
  return 'Something went wrong. Check your connection and try again.'
}

export default function SignIn() {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function sendCode(): Promise<boolean> {
    if (!supabase) return false
    setBusy(true)
    setError(null)
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false },
      })
      if (err) {
        setError(plainError(err, 'email'))
        return false
      }
      setWait(RESEND_SECONDS)
      return true
    } catch {
      setError(plainError({}, 'email'))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault()
    if (await sendCode()) {
      setCode('')
      setStep('code')
    }
  }

  async function onResend() {
    if (await sendCode()) setCode('')
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    try {
      const { error: err } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'email',
      })
      if (err) setError(plainError(err, 'code'))
      // On success the session hook picks up the new session.
    } catch {
      setError(plainError({}, 'code'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="signin-wrap">
      <div className="signin-card">
        <h1>Travel Planner</h1>
        <p className="muted">Sign in with a code sent to your email.</p>

        {step === 'email' ? (
          <form onSubmit={onSend}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="field"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="signin-actions">
              <button className="btn btn-primary" type="submit" disabled={busy || !email.trim()}>
                Send code
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={onVerify}>
            <p>We sent a code to {email}.</p>
            <label htmlFor="code">Code from the email</label>
            <input
              id="code"
              className="field"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              pattern="[0-9]*"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="signin-actions">
              <button className="btn btn-primary" type="submit" disabled={busy || code.length < 6}>
                Sign in
              </button>
            </div>
            <div className="signin-links">
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setStep('email')
                  setCode('')
                  setError(null)
                }}
              >
                Use a different email
              </button>
              <button type="button" className="btn-link" disabled={wait > 0 || busy} onClick={onResend}>
                {wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  )
}
