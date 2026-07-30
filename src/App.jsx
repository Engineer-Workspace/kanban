/**
 * App - Root component with routing
 * Handles auth-based route protection and redirects
 */

import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { canManageUsers } from './lib/rbac'
import Login from './components/auth/Login'
import Signup from './components/auth/Signup'
import PendingApproval from './components/auth/PendingApproval'
import Dashboard from './pages/Dashboard'
import BoardView from './pages/BoardView'
import AdminUsers from './pages/AdminUsers'
import { Loader2 } from 'lucide-react'

/**
 * Loading screen
 */
function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="animate-spin text-blue-600" size={32} />
        <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>
      </div>
    </div>
  )
}

/**
 * Protected route - requires authenticated user with active status
 */
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Check if user is pending or rejected
  if (user.status === 'pending' || user.status === 'rejected') {
    return <PendingApproval />
  }

  // Check if user has a role assigned
  if (!user.role) {
    return <PendingApproval />
  }

  return children
}

/**
 * Admin-only route
 */
function AdminRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) return <LoadingScreen />

  if (!user || user.status !== 'active' || !canManageUsers(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

/**
 * Public route - redirects to dashboard if already logged in
 */
function PublicRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) return <LoadingScreen />

  if (user && user.status === 'active' && user.role) {
    return <Navigate to="/dashboard" replace />
  }

  // If user is logged in but pending, show pending screen
  if (user && (user.status === 'pending' || user.status === 'rejected')) {
    return <PendingApproval />
  }

  return children
}

export default function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicRoute>
            <Signup />
          </PublicRoute>
        }
      />

      {/* Protected routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/board/:boardId"
        element={
          <ProtectedRoute>
            <BoardView />
          </ProtectedRoute>
        }
      />

      {/* Admin-only routes */}
      <Route
        path="/admin/users"
        element={
          <AdminRoute>
            <AdminUsers />
          </AdminRoute>
        }
      />

      {/* Default redirect */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}