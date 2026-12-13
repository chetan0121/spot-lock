import { Link, Navigate, Route, Routes } from 'react-router-dom'

export function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            <Link to="/" className="hover:text-slate-700">
              SpotLock
            </Link>
          </h1>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link className="text-slate-700 hover:text-slate-900" to="/login">
              Login
            </Link>
            <Link className="text-slate-700 hover:text-slate-900" to="/register">
              Register
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/login" element={<section>Login</section>} />
          <Route path="/register" element={<section>Register</section>} />
          <Route path="/" element={<section>Events</section>} />
          <Route path="/bookings" element={<section>My Bookings</section>} />
          <Route path="/admin" element={<section>Admin</section>} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </div>
  )
}
