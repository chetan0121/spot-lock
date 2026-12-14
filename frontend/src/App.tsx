import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Navbar } from './components/Navbar.tsx'
import { AuthProvider, useAuth } from './context/AuthContext.tsx'
import { AdminPage } from './pages/AdminPage.tsx'
import { EventsPage } from './pages/EventsPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { MyBookingsPage } from './pages/MyBookingsPage.tsx'
import { RegisterPage } from './pages/RegisterPage.tsx'
import type { UserRole } from './types/index.ts'

interface RequireAuthProps {
  children: ReactNode
  requiredRole?: UserRole
}

function RequireAuth({ children, requiredRole }: RequireAuthProps) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading session...</p>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading session...</p>
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

export function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-8">
          <Routes>
            <Route
              path="/login"
              element={
                <RedirectIfAuthenticated>
                  <LoginPage />
                </RedirectIfAuthenticated>
              }
            />
            <Route
              path="/register"
              element={
                <RedirectIfAuthenticated>
                  <RegisterPage />
                </RedirectIfAuthenticated>
              }
            />
            <Route
              path="/"
              element={
                <RequireAuth>
                  <EventsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/bookings"
              element={
                <RequireAuth>
                  <MyBookingsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth requiredRole="admin">
                  <AdminPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AuthProvider>
  )
}
