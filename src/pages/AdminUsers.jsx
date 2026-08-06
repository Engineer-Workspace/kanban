/**
 * AdminUsers - Admin panel for managing users
 * Approve/reject signups, assign/change roles
 * - Pending users show their requested role with a dropdown to change before approving
 * - Active users show their role (read-only — no changes after approval)
 * - Rejected users can be re-approved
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
  Trash2,
  Database,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { subscribeToAllUsers, approveUser, rejectUser, deleteUserDocument, toDate } from '../lib/firestore'
import { ROLES, ROLE_LABELS, ROLE_COLORS, SIGNUP_ROLES, canManageUsers } from '../lib/rbac'
import Header from '../components/layout/Header'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import BackupRestorePanel from '../components/admin/BackupRestorePanel'

export default function AdminUsers() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [activeTab, setActiveTab] = useState('users') // 'users' | 'backup'
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all') // all | pending | active | rejected
  const [rejectTarget, setRejectTarget] = useState(null)
  const [deleteUserTarget, setDeleteUserTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState(null) // uid of user being processed
  // Track the role selected for each pending user (defaults to their requestedRole)
  const [pendingRoles, setPendingRoles] = useState({})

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

  // Initialize pendingRoles when users load
  useEffect(() => {
    const initialRoles = {}
    users.forEach((u) => {
      if (u.status === 'pending') {
        // Default to requestedRole, or Researcher (lowest) if none
        initialRoles[u.uid] = u.requestedRole || ROLES.TEAM_MEMBER
      }
    })
    setPendingRoles((prev) => ({ ...prev, ...initialRoles }))
  }, [users])

  const handleApprove = async (targetUser) => {
    const role = pendingRoles[targetUser.uid] || ROLES.TEAM_MEMBER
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

  const handleReapprove = async (targetUser) => {
    setActionLoading(targetUser.uid)
    try {
      await approveUser(targetUser.uid, ROLES.TEAM_MEMBER, user.uid)
    } catch (err) {
      console.error('Error re-approving user:', err)
      alert('Failed to re-approve user. Please try again.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return
    setActionLoading(deleteUserTarget.uid)
    try {
      await deleteUserDocument(deleteUserTarget.uid)
      setDeleteUserTarget(null)
    } catch (err) {
      console.error('Error deleting user:', err)
      alert('Failed to delete user. Please try again.')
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
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <ShieldCheck size={28} className="text-blue-600" />
            Admin Administration Panel
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
            Manage user roles & access, delete accounts, and configure database backups
          </p>
        </div>

        {/* Top Tab Navigation */}
        <div className="flex border-b border-gray-200 dark:border-gray-700 mb-8 gap-6">
          <button
            onClick={() => setActiveTab('users')}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'users'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            <Users size={18} />
            User Management ({users.length})
          </button>

          <button
            onClick={() => setActiveTab('backup')}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'backup'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
          >
            <Database size={18} />
            Backup & Restore Settings
          </button>
        </div>

        {activeTab === 'backup' ? (
          <BackupRestorePanel currentUser={user} />
        ) : (
          <>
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
                    const isPending = u.status === 'pending'
                    const selectedRole = pendingRoles[u.uid] || u.requestedRole || ROLES.TEAM_MEMBER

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
                          {isPending ? (
                            /* Pending: show dropdown to select role before approving */
                            <div className="flex items-center gap-2">
                              <select
                                value={selectedRole}
                                onChange={(e) =>
                                  setPendingRoles((prev) => ({
                                    ...prev,
                                    [u.uid]: e.target.value,
                                  }))
                                }
                                className="px-2.5 py-1 rounded-md text-xs font-medium border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                              >
                                {SIGNUP_ROLES.map((role) => {
                                  return (
                                    <option key={role} value={role}>
                                      {ROLE_LABELS[role]}
                                    </option>
                                  )
                                })}
                              </select>
                              {u.requestedRole && (
                                <span className="text-xs text-gray-400 dark:text-gray-500">
                                  (requested: {ROLE_LABELS[u.requestedRole]})
                                </span>
                              )}
                            </div>
                          ) : u.status === 'active' ? (
                            /* Active: show role badge (read-only — no changes after approval) */
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                                roleColor
                                  ? `${roleColor.bg} ${roleColor.text} ${roleColor.darkBg} ${roleColor.darkText}`
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${roleColor?.dot || 'bg-gray-400'}`} />
                              {u.role ? ROLE_LABELS[u.role] : 'No role'}
                            </span>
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
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              {isPending && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="success"
                                    onClick={() => handleApprove(u)}
                                  >
                                    <Check size={14} />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setRejectTarget(u)}
                                  >
                                    <X size={14} />
                                    Reject
                                  </Button>
                                </>
                              )}

                              {u.status === 'rejected' && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleReapprove(u)}
                                >
                                  <Check size={14} />
                                  Re-approve
                                </Button>
                              )}

                              {/* Delete user button (disabled for admins and self) */}
                              {u.role === ROLES.ADMIN ? (
                                <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 px-2.5 py-1 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-md">
                                  {isCurrentUser ? 'You (Admin)' : 'Protected Admin'}
                                </span>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => setDeleteUserTarget(u)}
                                  title="Delete User Account"
                                >
                                  <Trash2 size={14} />
                                </Button>
                              )}
                            </div>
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
                const isPending = u.status === 'pending'
                const selectedRole = pendingRoles[u.uid] || u.requestedRole || ROLES.TEAM_MEMBER

                return (
                  <div key={u.uid} className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-medium flex-shrink-0">
                          {u.displayName?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            {u.displayName || 'Unknown'}
                            {isCurrentUser && (
                              <span className="ml-2 text-xs text-blue-600 dark:text-blue-400 font-semibold">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {u.email}
                          </p>
                        </div>
                      </div>

                      {u.role !== ROLES.ADMIN && (
                        <button
                          onClick={() => setDeleteUserTarget(u)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                          title="Delete User"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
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

                    {/* Pending: role selector + approve/reject */}
                    {isPending && (
                      <div className="space-y-2">
                        <select
                          value={selectedRole}
                          onChange={(e) =>
                            setPendingRoles((prev) => ({
                              ...prev,
                              [u.uid]: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                        >
                          {SIGNUP_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => handleApprove(u)}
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
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
          </>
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

      {/* Delete user confirmation */}
      <ConfirmDialog
        isOpen={!!deleteUserTarget}
        onClose={() => setDeleteUserTarget(null)}
        onConfirm={handleDeleteUser}
        title="Delete User Account"
        message={`Are you sure you want to permanently delete "${deleteUserTarget?.displayName || deleteUserTarget?.email}"? This will remove their user account.`}
        confirmText="Delete User"
        loading={actionLoading === deleteUserTarget?.uid}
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