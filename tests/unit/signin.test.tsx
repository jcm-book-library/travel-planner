import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

const signInWithPassword = vi.fn()

vi.mock('../../src/lib/supabase', () => ({
  isConfigured: true,
  supabase: { auth: { signInWithPassword: (a: unknown) => signInWithPassword(a) } },
}))

import SignIn from '../../src/features/auth/SignIn'

beforeEach(() => {
  signInWithPassword.mockReset()
})

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, password: string) {
  await user.type(screen.getByLabelText('Email'), ' me@example.com ')
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('SignIn', () => {
  it('keeps Sign in disabled until both fields are filled', async () => {
    const user = userEvent.setup()
    render(<SignIn />)
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled()
    await user.type(screen.getByLabelText('Password'), 'pw')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('signs in with the trimmed email and the password', async () => {
    signInWithPassword.mockResolvedValue({ error: null })
    const user = userEvent.setup()
    render(<SignIn />)
    await fillAndSubmit(user, 'correct horse')
    await waitFor(() =>
      expect(signInWithPassword).toHaveBeenCalledWith({ email: 'me@example.com', password: 'correct horse' }),
    )
  })

  it('shows a plain-words error for a wrong password', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials', status: 400 } })
    const user = userEvent.setup()
    render(<SignIn />)
    await fillAndSubmit(user, 'wrong')
    expect(await screen.findByRole('alert')).toHaveTextContent("That email and password don't match.")
  })

  it('shows a plain-words error when rate limited', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'Request rate limit reached', status: 429 } })
    const user = userEvent.setup()
    render(<SignIn />)
    await fillAndSubmit(user, 'pw')
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many tries.')
  })
})
