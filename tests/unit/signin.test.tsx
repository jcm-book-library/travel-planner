import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

const signInWithOtp = vi.fn()
const verifyOtp = vi.fn()

vi.mock('../../src/lib/supabase', () => ({
  isConfigured: true,
  supabase: { auth: { signInWithOtp: (a: unknown) => signInWithOtp(a), verifyOtp: (a: unknown) => verifyOtp(a) } },
}))

import SignIn from '../../src/features/auth/SignIn'

beforeEach(() => {
  signInWithOtp.mockReset().mockResolvedValue({ error: null })
  verifyOtp.mockReset()
})

async function toCodeStep(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'me@example.com')
  await user.click(screen.getByRole('button', { name: 'Send code' }))
  await screen.findByText('We sent a code to me@example.com.')
}

describe('SignIn', () => {
  it('moves from email to code after Send code', async () => {
    const user = userEvent.setup()
    render(<SignIn />)
    await toCodeStep(user)
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      options: { shouldCreateUser: false },
    })
    expect(screen.getByLabelText('Code from the email')).toBeInTheDocument()
  })

  it('verifies the typed code with type email', async () => {
    verifyOtp.mockResolvedValue({ error: null })
    const user = userEvent.setup()
    render(<SignIn />)
    await toCodeStep(user)
    await user.type(screen.getByLabelText('Code from the email'), '123456')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() =>
      expect(verifyOtp).toHaveBeenCalledWith({ email: 'me@example.com', token: '123456', type: 'email' }),
    )
  })

  it('shows a plain-words error for a wrong code', async () => {
    verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid', status: 403 } })
    const user = userEvent.setup()
    render(<SignIn />)
    await toCodeStep(user)
    await user.type(screen.getByLabelText('Code from the email'), '000000')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That code didn't work. Check it, or send a new one.",
    )
  })
})
