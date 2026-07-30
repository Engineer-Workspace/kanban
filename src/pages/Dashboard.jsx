/**
 * Dashboard - Board management page
 * Shows all boards the user is a member of, allows creating/deleting boards
 */

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Kanban, Trash2, Users, Calendar, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { subscribeToBoards, createBoard, deleteBoard, subscribeToAllUsers, toDate } from '../lib/firestore'
import { canDeleteBoard, canCreateBoard, ROLE_LABELS, ROLE_COLORS, getAssignableUsers } from '../lib/rbac'
import Header from '../components/layout/Header'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [boards, setBoards] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // New board form state
  const [boardName, setBoardName] = useState('')
  const [boardDescription, setBoardDescription] = useState('')
  const [selectedMembers, setSelectedMembers] = useState([])
  const [creating, setCreating] = useState(false)

  // Subscribe to boards
  useEffect(() => {
    if (!user?.uid) return
    const unsub = subscribeToBoards(user.uid, (data) => {
      setBoards(data)
      setLoading(false)
    })
    return unsub
  }, [user?.uid])

  // Subscribe to all users (for member selection)
  useEffect(() => {
    if (!user?.uid) return
    const unsub = subscribeToAllUsers((data) => {
      // Only show active users
      setAllUsers(data.filter((u) => u.status === 'active'))
    })
    return unsub
  }, [user?.uid])

  const handleCreateBoard = async (e) => {
    e.preventDefault()
    if (!boardName.trim()) return

    setCreating(true)
    try {
      // Always include the creator as a member
      const memberIds = [...new Set([user.uid, ...selectedMembers])]

      const boardId = await createBoard({
        name: boardName.trim(),
        description: boardDescription.trim(),
        createdById: user.uid,
        createdByEmail: user.email,
        createdByRole: user.role,
        memberIds,
      })

      // Reset form
      setBoardName('')
      setBoardDescription('')
      setSelectedMembers([])
      setShowCreateModal(false)

      // Navigate to the new board
      navigate(`/board/${boardId}`)
    } catch (err) {
      console.error('Error creating board:', err)
      alert('Failed to create board. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteBoard = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteBoard(deleteTarget.id)
      setDeleteTarget(null)
    } catch (err) {
      console.error('Error deleting board:', err)
      alert('Failed to delete board. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  const toggleMember = (uid) => {
    setSelectedMembers((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    )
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Page header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Boards</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Manage your Kanban boards and collaborate with your team
            </p>
          </div>
          {canCreateBoard(user?.role) && (
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus size={18} />
              New Board
            </Button>
          )}
        </div>

        {/* Boards grid */}
        {boards.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-20 h-20 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-4">
              <Kanban size={40} className="text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              No boards yet
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-sm">
              Create your first Kanban board to start managing tasks and collaborating
              with your team.
            </p>
            {canCreateBoard(user?.role) && (
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus size={18} />
                Create Your First Board
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {boards.map((board) => {
              const canDelete = canDeleteBoard(user, board)
              const createdDate = toDate(board.createdAt)
              const memberCount = board.memberIds?.length || 0

              return (
                <div
                  key={board.id}
                  onClick={() => navigate(`/board/${board.id}`)}
                  className="group relative bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 cursor-pointer hover:shadow-lg hover:border-blue-300 dark:hover:border-blue-600 transition-all"
                >
                  {/* Board icon */}
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white mb-4">
                    <Kanban size={24} />
                  </div>

                  {/* Board info */}
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                    {board.name}
                  </h3>
                  {board.description && (
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 line-clamp-2">
                      {board.description}
                    </p>
                  )}

                  {/* Meta info */}
                  <div className="flex items-center gap-4 text-xs text-gray-400 dark:text-gray-500">
                    <span className="flex items-center gap-1">
                      <Users size={14} />
                      {memberCount} {memberCount === 1 ? 'member' : 'members'}
                    </span>
                    {createdDate && (
                      <span className="flex items-center gap-1">
                        <Calendar size={14} />
                        {createdDate.toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* Creator badge */}
                  {board.createdById === user.uid && (
                    <span className="absolute top-4 right-4 px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      Owner
                    </span>
                  )}

                  {/* Delete button */}
                  {canDelete && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteTarget(board)
                      }}
                      className="absolute bottom-4 right-4 p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete board"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Create Board Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Board"
        size="md"
      >
        <form onSubmit={handleCreateBoard} className="space-y-4">
          {/* Board name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Board Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={boardName}
              onChange={(e) => setBoardName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="e.g., Product Development"
              autoFocus
            />
          </div>

          {/* Board description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <textarea
              value={boardDescription}
              onChange={(e) => setBoardDescription(e.target.value)}
              rows={3}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
              placeholder="Brief description of this board..."
            />
          </div>

          {/* Member selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Add Team Members
            </label>
            <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-2 space-y-1">
              {allUsers
                .filter((u) => u.uid !== user.uid)
                .map((u) => {
                  const roleColor = u.role ? ROLE_COLORS[u.role] : null
                  const isSelected = selectedMembers.includes(u.uid)
                  return (
                    <label
                      key={u.uid}
                      className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-900/20'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleMember(u.uid)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      />
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-medium">
                        {u.displayName?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          {u.displayName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {u.email}
                        </p>
                      </div>
                      {u.role && roleColor && (
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${roleColor.bg} ${roleColor.text} ${roleColor.darkBg} ${roleColor.darkText}`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      )}
                    </label>
                  )
                })}
              {allUsers.filter((u) => u.uid !== user.uid).length === 0 && (
                <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4">
                  No other active users to add
                </p>
              )}
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              You'll be added as a member automatically
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowCreateModal(false)} type="button">
              Cancel
            </Button>
            <Button type="submit" loading={creating} disabled={!boardName.trim()}>
              <Plus size={18} />
              Create Board
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteBoard}
        title="Delete Board"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This will permanently delete the board and all its tasks. This action cannot be undone.`}
        confirmText="Delete Board"
        loading={deleting}
      />
    </div>
  )
}