/**
 * Dashboard - Board management page with My Tasks overview
 * Shows all boards the user is a member of, plus tasks assigned to them
 */

import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Kanban,
  Trash2,
  Users,
  Calendar,
  Loader2,
  ListTodo,
  ChevronRight,
  AlertCircle,
  CheckSquare,
  Square,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  subscribeToBoards,
  createBoard,
  deleteBoard,
  subscribeToAllUsers,
  subscribeToTasks,
  subscribeToMyTasks,
  toDate,
} from '../lib/firestore'
import {
  canDeleteBoard,
  canCreateBoard,
  ROLE_LABELS,
  ROLE_COLORS,
} from '../lib/rbac'
import Header from '../components/layout/Header'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [boards, setBoards] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [allTasks, setAllTasks] = useState({}) // boardId -> tasks[]
  const [myTasks, setMyTasks] = useState([]) // tasks assigned to current user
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
      setAllUsers(data.filter((u) => u.status === 'active'))
    })
    return unsub
  }, [user?.uid])

  // Subscribe to tasks for each board
  // Reset allTasks when boards change to prevent stale data
  useEffect(() => {
    // Reset tasks when boards change
    setAllTasks({})

    if (boards.length === 0) return

    const unsubs = boards.map((board) => {
      return subscribeToTasks(board.id, (tasks) => {
        setAllTasks((prev) => ({ ...prev, [board.id]: tasks }))
      })
    })

    return () => {
      unsubs.forEach((unsub) => unsub())
    }
  }, [boards])

  // Subscribe to tasks assigned to the current user (direct query by assignedToId)
  // This is more robust than filtering from allTasks — works even if board membership hasn't updated yet
  useEffect(() => {
    if (!user?.uid) return
    const unsub = subscribeToMyTasks(user.uid, (tasks) => {
      setMyTasks(tasks)
    })
    return unsub
  }, [user?.uid])

  // Build a board lookup map
  const boardMap = useMemo(() => {
    const map = {}
    boards.forEach((b) => {
      map[b.id] = b
    })
    return map
  }, [boards])

  // Tasks assigned to the current user — uses direct query (subscribeToMyTasks)
  // Enriches with board name from boardMap
  const myAssignedTasks = useMemo(() => {
    const tasks = myTasks.map((task) => ({
      ...task,
      boardId: task.boardId,
      boardName: boardMap[task.boardId]?.name || 'Unknown Board',
    }))
    // Sort by due date (tasks with no due date at the end)
    tasks.sort((a, b) => {
      const aDate = a.dueDate?.toMillis?.() || 0
      const bDate = b.dueDate?.toMillis?.() || 0
      return aDate - bDate
    })
    return tasks
  }, [myTasks, boardMap])

  // All tasks across all boards (for shared visibility)
  const allBoardTasks = useMemo(() => {
    const tasks = []
    Object.entries(allTasks).forEach(([boardId, boardTasks]) => {
      boardTasks.forEach((task) => {
        tasks.push({
          ...task,
          boardId,
          boardName: boardMap[boardId]?.name || 'Unknown Board',
        })
      })
    })
    return tasks
  }, [allTasks, boardMap])

  const handleCreateBoard = async (e) => {
    e.preventDefault()
    if (!boardName.trim()) return

    setCreating(true)
    try {
      const memberIds = [...new Set([user.uid, ...selectedMembers])]

      const boardId = await createBoard({
        name: boardName.trim(),
        description: boardDescription.trim(),
        createdById: user.uid,
        createdByEmail: user.email,
        createdByRole: user.role,
        memberIds,
      })

      setBoardName('')
      setBoardDescription('')
      setSelectedMembers([])
      setShowCreateModal(false)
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
        {/* ===== MY TASKS SECTION ===== */}
        <div className="mb-12">
          <div className="flex items-center gap-2 mb-5">
            <ListTodo size={22} className="text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              My Tasks
            </h2>
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
              {myAssignedTasks.length}
            </span>
          </div>

          {myAssignedTasks.length > 0 ? (
            <div className="card-grid">
              {myAssignedTasks.slice(0, 12).map((task) => {
                const dueDate = toDate(task.dueDate)
                const isOverdue = dueDate && dueDate < new Date() && task.columnId !== 'col-done'
                const completedSubtasks = task.subtasks?.filter((s) => s.completed)?.length || 0
                const totalSubtasks = task.subtasks?.length || 0

                return (
                  <div
                    key={task.id}
                    onClick={() => navigate(`/board/${task.boardId}`)}
                    className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 cursor-pointer hover:shadow-md hover:border-blue-300 dark:hover:border-blue-600 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-sm font-medium text-gray-900 dark:text-white line-clamp-2 flex-1">
                        {task.title}
                      </p>
                      {task.priority && task.priority !== 'low' && (
                        <span
                          className={`flex-shrink-0 px-1.5 py-0.5 rounded text-xs font-medium ${
                            task.priority === 'urgent'
                              ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300'
                              : task.priority === 'high'
                              ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300'
                              : 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300'
                          }`}
                        >
                          {task.priority}
                        </span>
                      )}
                    </div>

                    {/* Board name */}
                    <p className="text-xs text-gray-400 dark:text-gray-500 mb-2 flex items-center gap-1">
                      <Kanban size={12} />
                      {task.boardName}
                    </p>

                    {/* Subtask progress */}
                    {totalSubtasks > 0 && (
                      <div className="flex items-center gap-1.5 mb-2 text-xs text-gray-500 dark:text-gray-400">
                        {completedSubtasks === totalSubtasks ? (
                          <CheckSquare size={12} className="text-green-500" />
                        ) : (
                          <Square size={12} />
                        )}
                        <span>
                          {completedSubtasks}/{totalSubtasks}
                        </span>
                      </div>
                    )}

                    {/* Due date */}
                    {dueDate && (
                      <span
                        className={`flex items-center gap-1 text-xs ${
                          isOverdue
                            ? 'text-red-600 dark:text-red-400 font-medium'
                            : 'text-gray-500 dark:text-gray-400'
                        }`}
                      >
                        {isOverdue ? <AlertCircle size={12} /> : <Calendar size={12} />}
                        {dueDate.toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                )
              })}
              {myAssignedTasks.length > 12 && (
                <div className="flex items-center justify-center p-4 text-sm text-gray-400 dark:text-gray-500">
                  +{myAssignedTasks.length - 12} more tasks
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-8 text-center">
              <p className="text-sm text-gray-400 dark:text-gray-500">
                No tasks assigned to you yet. When a manager or lead assigns you a task, it will appear here.
              </p>
            </div>
          )}
        </div>

        {/* ===== BOARDS SECTION ===== */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Boards</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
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
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-blue-600 text-white mb-4">
              <Kanban size={24} />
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
          <div className="card-grid">
            {boards.map((board) => {
              const canDelete = canDeleteBoard(user, board)
              const createdDate = toDate(board.createdAt)
              const memberCount = board.memberIds?.length || 0
              const boardTaskCount = allTasks[board.id]?.length || 0

              return (
                <div
                  key={board.id}
                  onClick={() => navigate(`/board/${board.id}`)}
                  className="group relative bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 cursor-pointer hover:shadow-lg hover:border-blue-300 dark:hover:border-blue-600 transition-all"
                >
                  {/* Board icon */}
                  <div className="w-12 h-12 rounded-lg bg-blue-600 flex items-center justify-center text-white mb-4">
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
                    <span className="flex items-center gap-1">
                      <ListTodo size={14} />
                      {boardTaskCount} {boardTaskCount === 1 ? 'task' : 'tasks'}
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
                      <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-medium">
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