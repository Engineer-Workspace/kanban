/**
 * Signup - User registration page with optional admin code
 */

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, User, UserPlus, AlertCircle, Kanban, ShieldCheck, Briefcase } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { SIGNUP_ROLES, ROLE_LABELS, ROLES } from '../../lib/rbac'
import Button from '../ui/Button'

export default function Signup() {
  const navigate = useNavigate()
  const { signup } = useAuth()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [selectedRole, setSelectedRole] = useState('')
  const [adminCode, setAdminCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Is admin role selected?
  const isAdminRoleSelected = selectedRole === ROLES.ADMIN

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    // Validation
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    if (!selectedRole) {
      setError('Please select a role')
      return
    }
    if (isAdminRoleSelected && !adminCode.trim()) {
      setError('Admin Passcode is required to sign up as Administrator')
      return
    }

    setLoading(true)

    try {
      await signup(email, password, displayName, adminCode, selectedRole)
      navigate('/dashboard')
    } catch (err) {
      const errorMessages = {
        'auth/email-already-in-use': 'An account with this email address already exists. Only one person can register with one email ID.',
        'auth/invalid-email': 'Invalid email address format',
        'auth/weak-password': 'Password is too weak (minimum 6 characters)',
        'auth/network-request-failed': 'Network error. Please check your connection',
      }
      setError(errorMessages[err.code] || err.message || 'Failed to sign up')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white mb-4 shadow-lg shadow-blue-500/30">
            <Kanban size={28} />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">Kanban Flow</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5 font-normal">
            Create your account to get started
          </p>
        </div>

        {/* Form card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl dark:shadow-2xl border border-gray-100 dark:border-gray-800 p-8 sm:p-10 transition-all">
          {error && (
            <div className="mb-6 flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-sm font-medium">
              <AlertCircle size={18} className="flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Display Name */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Full Name
              </label>
              <div className="relative flex items-center">
                <User size={18} className="absolute left-3.5 text-gray-400 dark:text-gray-500 pointer-events-none z-10" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full input-with-icon pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
                  placeholder="John Doe"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Email Address
              </label>
              <div className="relative flex items-center">
                <Mail size={18} className="absolute left-3.5 text-gray-400 dark:text-gray-500 pointer-events-none z-10" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full input-with-icon pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock size={18} className="absolute left-3.5 text-gray-400 dark:text-gray-500 pointer-events-none z-10" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full input-with-icon pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Confirm Password
              </label>
              <div className="relative flex items-center">
                <Lock size={18} className="absolute left-3.5 text-gray-400 dark:text-gray-500 pointer-events-none z-10" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full input-with-icon pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {/* Role Selection */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Select Your Role <span className="text-red-500">*</span>
              </label>
              <div className="relative flex items-center">
                <Briefcase
                  size={18}
                  className="absolute left-3.5 text-gray-400 dark:text-gray-500 pointer-events-none z-10"
                />
                <select
                  required
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full input-with-icon pr-8 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/80 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
                >
                  <option value="">Choose a role...</option>
                  {SIGNUP_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]} {role === ROLES.ADMIN ? '(Requires Admin Passcode)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                {isAdminRoleSelected
                  ? 'Administrator role grants full access and requires valid Admin Passcode below.'
                  : 'Your role will be reviewed by an admin before approval.'}
              </p>
            </div>

            {/* Admin Passcode (Required if Admin role is selected) */}
            {isAdminRoleSelected && (
              <div className="p-3.5 bg-purple-50/80 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-900/50">
                <label className="block text-xs font-semibold uppercase tracking-wider text-purple-900 dark:text-purple-300 mb-1.5 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-purple-600 dark:text-purple-400" />
                  Admin Passcode <span className="text-red-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <Lock
                    size={18}
                    className="absolute left-3.5 text-purple-400 dark:text-purple-500 pointer-events-none z-10"
                  />
                  <input
                    type="password"
                    required
                    value={adminCode}
                    onChange={(e) => setAdminCode(e.target.value)}
                    className="w-full input-with-icon pr-4 py-2.5 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 outline-none transition-all text-sm font-mono"
                    placeholder="Enter admin passcode"
                  />
                </div>
                <p className="text-xs text-purple-600 dark:text-purple-400 mt-1.5">
                  Mandatory for Administrator signup.
                </p>
              </div>
            )}

            <Button type="submit" loading={loading} className="w-full py-3 rounded-xl text-sm font-semibold shadow-md shadow-blue-500/20 mt-3" size="lg">
              <UserPlus size={18} />
              Create Account
            </Button>
          </form>

          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline font-semibold"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}