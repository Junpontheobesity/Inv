import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  refreshSession: vi.fn(),
}))

vi.mock('./api', () => ({
  getCurrentUser: mocks.getCurrentUser,
  login: mocks.login,
  logout: mocks.logout,
  refreshSession: mocks.refreshSession,
}))

import { AuthProvider } from './context'
import { ProtectedRoute } from '@/app/routeGuards'
import { clearTokens, getAccessToken, getRefreshToken } from '@/lib/authTokens'
import { useAuth } from './useAuth'

function LoginControl({ rememberDevice }: { rememberDevice?: boolean }) {
  const { login, isAuthenticated } = useAuth()
  return (
    <>
      <button
        type="button"
        onClick={() =>
          void login('admin', 'Strong-owner-password-42', rememberDevice)
        }
      >
        Establish session
      </button>
      <p>{isAuthenticated ? 'Authenticated' : 'Unauthenticated'}</p>
    </>
  )
}

function LogoutControl() {
  const { logout } = useAuth()
  return (
    <button
      type="button"
      onClick={() => {
        void logout().catch(() => undefined)
      }}
    >
      Log out
    </button>
  )
}

function renderProtectedApp(client = new QueryClient()) {
  return {
    queryClient: client,
    ...render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
              <Routes>
                <Route element={<ProtectedRoute />}>
                  <Route
                    path="/dashboard"
                    element={
                      <>
                        <h1>Dashboard</h1>
                        <LogoutControl />
                      </>
                    }
                  />
                </Route>
                <Route path="/login" element={<h1>Login</h1>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </StrictMode>,
    ),
  }
}

function renderLoginApp(rememberDevice?: boolean, client = new QueryClient()) {
  return render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route
                path="/login"
                element={<LoginControl rememberDevice={rememberDevice} />}
              />
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<h1>Dashboard</h1>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}

describe('AuthProvider session restoration', () => {
  beforeEach(() => {
    mocks.getCurrentUser.mockReset()
    mocks.login.mockReset()
    mocks.logout.mockReset()
    mocks.refreshSession.mockReset()
    clearTokens()
    localStorage.setItem('shark.refreshToken', 'refresh-original')
  })

  it('restores a rotated session once when StrictMode replays the startup effect', async () => {
    let refreshTokenUsed = false
    mocks.refreshSession.mockImplementation(async () => {
      if (refreshTokenUsed) {
        throw new Error('Refresh token has already been rotated.')
      }
      refreshTokenUsed = true
      return { access: 'access-restored', refresh: 'refresh-rotated' }
    })
    mocks.getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      full_name: 'SHARK Admin',
      email: 'admin@example.com',
      role: 'admin',
      is_active: true,
    })

    renderProtectedApp()

    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument()
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1)
    expect(mocks.getCurrentUser).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('shark.refreshToken')).toBe('refresh-rotated')
  })

  it('establishes the authenticated context after successful login', async () => {
    clearTokens()
    mocks.login.mockResolvedValue({
      access: 'access-login',
      refresh: 'refresh-login',
    })
    mocks.getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      full_name: 'SHARK Admin',
      email: 'admin@example.com',
      role: 'admin',
      is_active: true,
    })

    renderLoginApp()

    await userEvent.click(screen.getByRole('button', { name: 'Establish session' }))

    await waitFor(() => {
      expect(screen.getByText('Authenticated')).toBeInTheDocument()
    })
    expect(getAccessToken()).toBe('access-login')
    expect(getRefreshToken()).toBe('refresh-login')
  })

  it('clears tokens and redirects when the active restore fails', async () => {
    mocks.refreshSession.mockRejectedValue(
      new Error('Refresh token is invalid or expired.'),
    )

    renderProtectedApp()

    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument()
    expect(mocks.getCurrentUser).not.toHaveBeenCalled()
    expect(localStorage.getItem('shark.refreshToken')).toBeNull()
    expect(sessionStorage.getItem('shark.refreshToken')).toBeNull()
  })

  it('stores the refresh token in sessionStorage when rememberDevice is false', async () => {
    clearTokens()
    mocks.login.mockResolvedValue({
      access: 'access-session',
      refresh: 'refresh-session',
    })
    mocks.getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      full_name: 'SHARK Admin',
      email: 'admin@example.com',
      role: 'admin',
      is_active: true,
    })

    renderLoginApp(false)

    await userEvent.click(screen.getByRole('button', { name: 'Establish session' }))

    await waitFor(() => {
      expect(screen.getByText('Authenticated')).toBeInTheDocument()
    })
    expect(getAccessToken()).toBe('access-session')
    expect(getRefreshToken()).toBe('refresh-session')
    expect(sessionStorage.getItem('shark.refreshToken')).toBe('refresh-session')
    expect(localStorage.getItem('shark.refreshToken')).toBeNull()

    clearTokens()
    expect(sessionStorage.getItem('shark.refreshToken')).toBeNull()
    expect(localStorage.getItem('shark.refreshToken')).toBeNull()
  })

  it('preserves sessionStorage across refresh token rotation', async () => {
    clearTokens()
    sessionStorage.setItem('shark.refreshToken', 'refresh-session-original')
    mocks.refreshSession.mockResolvedValue({
      access: 'access-session-restored',
      refresh: 'refresh-session-rotated',
    })
    mocks.getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      full_name: 'SHARK Admin',
      email: 'admin@example.com',
      role: 'admin',
      is_active: true,
    })

    renderProtectedApp()

    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument()
    expect(sessionStorage.getItem('shark.refreshToken')).toBe(
      'refresh-session-rotated',
    )
    expect(localStorage.getItem('shark.refreshToken')).toBeNull()
  })

  it('clears cached queries on logout even when the logout request fails', async () => {
    mocks.refreshSession.mockResolvedValue({
      access: 'access-restored',
      refresh: 'refresh-rotated',
    })
    mocks.getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      full_name: 'SHARK Admin',
      email: 'admin@example.com',
      role: 'admin',
      is_active: true,
    })
    mocks.logout.mockRejectedValue(new Error('Network error'))

    const queryClient = new QueryClient()
    queryClient.setQueryData(['users', 'list'], { results: [{ id: 1 }] })

    renderProtectedApp(queryClient)

    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument()
    })
    expect(queryClient.getQueryData(['users', 'list'])).toBeUndefined()
  })

  it('clears cached queries on forced logout', async () => {
    mocks.refreshSession.mockResolvedValue({
      access: 'access-restored',
      refresh: 'refresh-rotated',
    })
    mocks.getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      full_name: 'SHARK Admin',
      email: 'admin@example.com',
      role: 'admin',
      is_active: true,
    })

    const queryClient = new QueryClient()
    queryClient.setQueryData(['users', 'list'], { results: [{ id: 1 }] })

    renderProtectedApp(queryClient)

    expect(
      await screen.findByRole('heading', { name: 'Dashboard' }),
    ).toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event('shark:auth-logout'))
    })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument()
    })
    expect(queryClient.getQueryData(['users', 'list'])).toBeUndefined()
  })
})
