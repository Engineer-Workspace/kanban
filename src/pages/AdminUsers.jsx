/**
 * AdminUsers - Admin panel for managing users
 * Approve/reject signups, assign/change roles
 */

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  Check,
  X,
  Loader2,
  ShieldCheck,
  Clock,
  UserCheck,
  UserX,
  ChevronDown,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { subscribeToAllUsers, approveUser, rejectUser, updateUserDocument, toDate } from '../lib/firestore'
import { ROLES, ROLE_LABELS, ROLE_COLORS, ALL_ROLES, canManageUsers } from '../lib/rbac'
import Header from '../components/layout/Header'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'

export default function AdminUsers() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all') // all | pending | active | rejected
  const [rejectTarget, setRejectTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState(null) // uid of user being processed
  const [roleDropdown, setRoleDropdown] = useState(null) // uid of user whose role dropdown is open

  // Redirect non-admins
  useEffect(() => {
    if (user && !canManageUsers(user.role)) {
      navigate('/dashboard')
    }
  }, [user, navigate])

  // Subscribe to all users
  useEffect(() => {
    const unsub = subscribeToAllUsers((data) => {
      setUsers(data)
      setLoading(false)
    })
    return unsub
  }, [])

  const handleApprove = async (targetUser, role) => {
    setActionLoading(targetUser.uid)
    try {
      await approveUser(targetUser.uid, role, user.uid)
    } catch (err) {
      console.error('Error approving user:', err)
      alert('Failed to approve user. Please try again.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!rejectTarget) return
    setActionLoading(rejectTarget.uid)
    try {
      await rejectUser(rejectTarget.uid)
      setRejectTarget(null)
    } catch (err) {
      console.error('Error rejecting user:', err)
      alert('Failed to reject user. Please try again.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleRoleChange = async (targetUser, newRole) => {
    setActionLoading(targetUser.uid)
    setRoleDropdown(null)
    try {
      await updateUserDocument(targetUser.uid, { role: newRole })
    } catch (err) {
      console.error('Error updating role:', err)
      alert('Failed to update role. Please try again.')
    } finally {
      setActionLoading(null)
    }
  }

  // Filter users
  const filteredUsers = users.filter((u) => {
    if (filter === 'all') return true
    return u.status === filter
  })

  // Stats
  const stats = {
    total: users.length,
    pending: users.filter((u) => u.status === 'pending').length,
    active: users.filter((u) => u.status === 'active').length,
    rejected: users.filter((u) => u.status === 'rejected').length,
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <Loader2 className="animate-spin text-blue-600" size={32} />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Header />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <ShieldCheck size={28} className="text-blue-600" />
            User Management
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Approve registrations, assign roles, and manage user access
          </p>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Users size={20} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Total Users</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <Clock size={20} className="text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.pending}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Pending</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <UserCheck size={20} className="text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.active}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Active</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <UserX size={20} className="text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.rejected}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Rejected</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 mb-6 bg-white dark:bg-gray-800 rounded-lg p-1 border border-gray-200 dark:border-gray-700 w-fit">
          {[
            { key: 'all', label: 'All' },
            { key: 'pending', label: 'Pending' },
            { key: 'active', label: 'Active' },
            { key: 'rejected', label: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filter === tab.key
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Users table */}
        {filteredUsers.length === 0 ? (
          <div className="text-center py-16">
            <Users size={48} className="mx-auto text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No users found</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Role
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Joined
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredUsers.map((u) => {
                    const roleColor = u.role ? ROLE_COLORS[u.role] : null
                    const isCurrentUser = u.uid === user.uid
                    const createdDate = toDate(u.createdAt)

                    return (
                      <tr key={u.uid} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                        {/* User info */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-medium">
                              {u.displayName?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">
                                {u.displayName || 'Unknown'}
                                {isCurrentUser && (
                                  <span className="ml-2 text-xs text-blue-600 dark:text-blue-400">
                                    (You)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">{u.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="px-6 py-4">
                          {u.status === 'active' ? (
                            <div className="relative">
                              <button
                                onClick={() =>
                                  setRoleDropdown(roleDropdown === u.uid ? null : u.uid)
                                }
                                disabled={isCurrentUser}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                                  roleColor
                                    ? `${roleColor.bg} ${roleColor.text} ${roleColor.darkBg} ${roleColor.darkText}`
                                    : 'bg-gray-100 text-gray-600'
                                } ${isCurrentUser ? 'opacity-60 cursor-not-allowed' : 'hover:opacity-80'}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${roleColor?.dot || 'bg-gray-400'}`} />
                                {u.role ? ROLE_LABELS[u.role] : 'No role'}
                                {!isCurrentUser && <ChevronDown size={14} />}
                              </button>

                              {/* Role dropdown */}
                              {roleDropdown === u.uid && (
                                <div className="absolute z-10 mt-1 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 py-1">
                                  {ALL_ROLES.map((role) => {
                                    const rc = ROLE_COLORS[role]
                                    return (
                                      <button
                                        key={role}
                                        onClick={() => handleRoleChange(u, role)}
                                        className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
                                          u.role === role
                                            ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-medium'
                                            : 'text-gray-700 dark:text-gray-300'
                                        }`}
                                      >
                                        <span className={`w-2 h-2 rounded-full ${rc.dot}`} />
                                        {ROLE_LABELS[role]}
                                      </button>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <StatusBadge status={u.status} />
                        </td>

                        {/* Joined date */}
                        <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                          {createdDate ? createdDate.toLocaleDateString() : '—'}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          {actionLoading === u.uid ? (
                            <Loader2 size={16} className="animate-spin text-blue-600 ml-auto" />
                          ) : u.status === 'pending' ? (
                            <div className="flex items-center justify-end gap-2">
                              {/* Quick approve with default role */}
                              <div className="relative inline-block">
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => handleApprove(u, ROLES.TEAM_MEMBER)}
                                >
                                  <Check size={14} />
                                  Approve
                                </Button>
                              </div>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setRejectTarget(u)}
                              >
                                <X size={14} />
                                Reject
                              </Button>
                            </div>
                          ) : u.status === 'rejected' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleApprove(u, ROLES.TEAM_MEMBER)}
                            >
                              <Check size={14} />
                              Re-approve
                            </Button>
                          ) : (
                            <span className="text-xs text-gray-400 dark:text-gray-500">Active</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
              {filteredUsers.map((u) => {
                const roleColor = u.role ? ROLE_COLORS[u.role] : null
                const isCurrentUser = u.uid === user.uid
                const createdDate = toDate(u.createdAt)

                return (
                  <div key={u.uid} className="p-4">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-medium flex-shrink-0">
                        {u.displayName?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {u.displayName || 'Unknown'}
                          {isCurrentUser && (
                            <span className="ml-2 text-xs text-blue-600 dark:text-blue-400">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {u.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {u.role && roleColor && (
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-medium ${roleColor.bg} ${roleColor.text} ${roleColor.darkBg} ${roleColor.darkText}`}
                          >
                            {ROLE_LABELS[u.role]}
                          </span>
                        )}
                        <StatusBadge status={u.status} />
                      </div>
                      {createdDate && (
                        <span className="text-xs text-gray-400 dark:text-gray-500">
                          {createdDate.toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    {/* Mobile actions */}
                    {u.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => handleApprove(u, ROLES.TEAM_MEMBER)}
                          className="flex-1"
                        >
                          <Check size={14} />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setRejectTarget(u)}
                          className="flex-1"
                        >
                          <X size={14} />
                          Reject
                        </Button>
                      </div>
                    )}

                    {/* Mobile role selector for active users */}
                    {u.status === 'active' && !isCurrentUser && (
                      <select
                        value={u.role || ''}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                      >
                        {ALL_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Reject confirmation */}
      <ConfirmDialog
        isOpen={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleReject}
        title="Reject User"
        message={`Are you sure you want to reject ${rejectTarget?.displayName || rejectTarget?.email}? They will not be able to access the application.`}
        confirmText="Reject User"
        loading={actionLoading === rejectTarget?.uid}
      />
    </div>
  )
}

/**
 * Status badge component
 */
function StatusBadge({ status }) {
  const styles = {
    pending: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  }

  const labels = {
    pending: 'Pending',
    active: 'Active',
    rejected: 'Rejected',
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${styles[status] || styles.pending}`}
    >
      {labels[status] || 'Unknown'}
    </span>
  )
}