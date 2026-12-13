import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.tsx'

export function Navbar() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          <Link to="/" className="hover:text-slate-700">
            SpotLock
          </Link>
        </h1>

        <nav className="flex items-center gap-4 text-sm font-medium">
          {!isLoading && user ? (
            <>
              <Link className="text-slate-700 hover:text-slate-900" to="/">
                Events
              </Link>
              <Link className="text-slate-700 hover:text-slate-900" to="/bookings">
                My Bookings
              </Link>
              {user.role === 'admin' && (
                <Link className="text-slate-700 hover:text-slate-900" to="/admin">
                  Admin
                </Link>
              )}
              <span className="text-slate-500">{user.name}</span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 transition-colors hover:bg-slate-100"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="text-slate-700 hover:text-slate-900" to="/login">
                Login
              </Link>
              <Link className="text-slate-700 hover:text-slate-900" to="/register">
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
