/**
 * BoardView - Main Kanban board page with drag & drop
 * Shows columns, tasks, search/filter, and task management
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import {
  ArrowLeft,
  Search,
  Filter,
  Loader2,
  X,
  Calendar,
  Tag as TagIcon,
  User as UserIcon,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  subscribeToBoard,
  subscribeToTasks,
  subscribeToAllUsers,
  createTask,
  updateTask,
  deleteTask,
  moveTask,
  reorderTasks,
  updateBoardColumns,
} from '../lib/firestore'
import { canDragTask, canDeleteTask, canEditBoard, ROLE_LABELS, ROLE_COLORS } from '../lib/rbac'
import Header from '../components/layout/Header'
import Column from '../components/board/Column'
import TaskCard from '../components/board/TaskCard'
import TaskModal from '../components/board/TaskModal'
import ColumnModal from '../components/board/ColumnModal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Button from '../components/ui/Button'
import { Plus } from 'lucide-react'

export default function BoardView() {
  const { boardId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [board, setBoard] = useState(null)
  const [tasks, setTasks] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTask, setActiveTask] = useState(null) // task being dragged

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('')
  const [filterAssignee, setFilterAssignee] = useState('all')
  const [filterPriority, setFilterPriority] = useState('all')
  const [filterLabel, setFilterLabel] = useState('all')
  const [showFilters, setShowFilters] = useState(false)

  // Task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [defaultColumnId, setDefaultColumnId] = useState('')

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Column / Panel Management state
  const [columnModalOpen, setColumnModalOpen] = useState(false)
  const [editingColumn, setEditingColumn] = useState(null)
  const [deleteColumnTarget, setDeleteColumnTarget] = useState(null)
  const [deletingColumn, setDeletingColumn] = useState(false)

  // Check if current user can manage panels (Admin or Board Owner)
  const canManageColumns = useMemo(() => {
    if (!user || !board) return false
    return canEditBoard(user, board)
  }, [user, board])

  // Sensors for drag & drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  // Subscribe to board data
  useEffect(() => {
    if (!boardId) return
    const unsub = subscribeToBoard(boardId, (data) => {
      setBoard(data)
      if (!data) {
        navigate('/dashboard')
      }
    })
    return unsub
  }, [boardId, navigate])

  // Subscribe to tasks
  useEffect(() => {
    if (!boardId) return
    const unsub = subscribeToTasks(boardId, (data) => {
      setTasks(data)
      setLoading(false)
    })
    return unsub
  }, [boardId])

  // Subscribe to all users (for assignee filter and task assignment)
  useEffect(() => {
    const unsub = subscribeToAllUsers((data) => {
      setAllUsers(data.filter((u) => u.status === 'active'))
    })
    return unsub
  }, [])

  // Collect all unique labels from tasks
  const allLabels = useMemo(() => {
    const labelMap = new Map()
    tasks.forEach((task) => {
      task.labels?.forEach((label) => {
        if (!labelMap.has(label.id)) {
          labelMap.set(label.id, label)
        }
      })
    })
    return Array.from(labelMap.values())
  }, [tasks])

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      // Search query
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const matchesTitle = task.title?.toLowerCase().includes(q)
        const matchesDesc = task.description?.toLowerCase().includes(q)
        if (!matchesTitle && !matchesDesc) return false
      }

      // Assignee filter
      if (filterAssignee !== 'all') {
        if (filterAssignee === 'unassigned') {
          if (task.assignedToId) return false
        } else if (task.assignedToId !== filterAssignee) {
          return false
        }
      }

      // Priority filter
      if (filterPriority !== 'all' && task.priority !== filterPriority) {
        return false
      }

      // Label filter
      if (filterLabel !== 'all') {
        if (!task.labels?.some((l) => l.id === filterLabel)) return false
      }

      return true
    })
  }, [tasks, searchQuery, filterAssignee, filterPriority, filterLabel])

  // Group tasks by column
  const tasksByColumn = useMemo(() => {
    const grouped = {}
    if (board?.columns) {
      board.columns.forEach((col) => {
        grouped[col.id] = []
      })
    }
    filteredTasks.forEach((task) => {
      if (!grouped[task.columnId]) {
        grouped[task.columnId] = []
      }
      grouped[task.columnId].push(task)
    })
    // Sort each column by order
    Object.keys(grouped).forEach((colId) => {
      grouped[colId].sort((a, b) => (a.order || 0) - (b.order || 0))
    })
    return grouped
  }, [filteredTasks, board])

  // Handle drag start
  const handleDragStart = useCallback((event) => {
    const task = tasks.find((t) => t.id === event.active.id)
    setActiveTask(task)
  }, [tasks])

  // Handle drag over (for cross-column movement)
  const handleDragOver = useCallback((event) => {
    const { active, over } = event
    if (!over) return

    const activeId = active.id
    const overId = over.id

    // Find the task being dragged
    const activeTaskItem = tasks.find((t) => t.id === activeId)
    if (!activeTaskItem) return

    // Check if user can drag this task
    if (!canDragTask(user, activeTaskItem)) return

    // Determine if we're dropping over a column or a task
    const overColumn = board?.columns?.find((c) => c.id === overId)
    const overTask = tasks.find((t) => t.id === overId)

    // If dropping over a different column, update the task's columnId
    let targetColumnId = activeTaskItem.columnId
    if (overColumn) {
      targetColumnId = overColumn.id
    } else if (overTask && overTask.columnId !== activeTaskItem.columnId) {
      targetColumnId = overTask.columnId
    }

    // If column changed, update immediately for visual feedback
    if (targetColumnId !== activeTaskItem.columnId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === activeId ? { ...t, columnId: targetColumnId } : t
        )
      )
    }
  }, [tasks, board, user])

  // Handle drag end
  const handleDragEnd = useCallback(async (event) => {
    const { active, over } = event
    setActiveTask(null)

    if (!over) return

    const activeId = active.id
    const overId = over.id

    const activeTaskItem = tasks.find((t) => t.id === activeId)
    if (!activeTaskItem) return

    // Check permission
    if (!canDragTask(user, activeTaskItem)) return

    // Determine target column
    const overColumn = board?.columns?.find((c) => c.id === overId)
    const overTask = tasks.find((t) => t.id === overId)

    let targetColumnId = activeTaskItem.columnId
    if (overColumn) {
      targetColumnId = overColumn.id
    } else if (overTask) {
      targetColumnId = overTask.columnId
    }

    // Get tasks in the target column (sorted by current order)
    const columnTasks = tasks
      .filter((t) => t.columnId === targetColumnId && t.id !== activeId)
      .sort((a, b) => (a.order || 0) - (b.order || 0))

    // Calculate new order
    let newOrder
    if (overTask && overTask.id !== activeId) {
      const overIndex = columnTasks.findIndex((t) => t.id === overTask.id)
      if (overIndex === -1) {
        newOrder = columnTasks.length
      } else {
        // Insert before the over task
        newOrder = columnTasks[overIndex].order
        // Shift tasks after the insertion point
        for (let i = overIndex; i < columnTasks.length; i++) {
          columnTasks[i].order = columnTasks[i].order + 1
        }
      }
    } else {
      // Dropped at the end of the column (or empty column)
      newOrder = columnTasks.length
    }

    // Update local state
    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeId
          ? { ...t, columnId: targetColumnId, order: newOrder }
          : t
      )
    )

    // Persist to Firestore
    try {
      await moveTask(activeId, targetColumnId, newOrder)

      // Reorder other affected tasks
      const tasksToUpdate = columnTasks
        .filter((t) => t.order !== tasks.find((orig) => orig.id === t.id)?.order)
        .map((t) => ({ id: t.id, order: t.order, columnId: targetColumnId }))

      if (tasksToUpdate.length > 0) {
        await reorderTasks(tasksToUpdate)
      }
    } catch (err) {
      console.error('Error moving task:', err)
      // Revert on error by re-fetching
    }
  }, [tasks, board, user])

  // Task modal handlers
  const handleAddTask = (columnId) => {
    setEditingTask(null)
    setDefaultColumnId(columnId)
    setTaskModalOpen(true)
  }

  const handleEditTask = (task) => {
    setEditingTask(task)
    setDefaultColumnId(task.columnId)
    setTaskModalOpen(true)
  }

  const handleSaveTask = async (taskData) => {
    if (editingTask) {
      // Update existing task
      await updateTask(editingTask.id, taskData)
    } else {
      // Create new task
      const maxOrder = Math.max(
        -1,
        ...tasks
          .filter((t) => t.columnId === taskData.columnId)
          .map((t) => t.order || 0)
      )
      await createTask({
        ...taskData,
        boardId,
        order: maxOrder + 1,
        createdById: user.uid,
        createdByEmail: user.email,
        createdByRole: user.role,
        createdByName: user.displayName,
      })
    }
  }

  const handleDeleteTask = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTask(deleteTarget.id)
      setDeleteTarget(null)
      setTaskModalOpen(false)
    } catch (err) {
      console.error('Error deleting task:', err)
      alert('Failed to delete task. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  /* ===== COLUMN / PANEL MANAGEMENT ===== */
  const handleOpenAddColumn = () => {
    setEditingColumn(null)
    setColumnModalOpen(true)
  }

  const handleOpenRenameColumn = (column) => {
    setEditingColumn(column)
    setColumnModalOpen(true)
  }

  const handleSaveColumn = async ({ name, color }) => {
    const currentColumns = board.columns || []
    let updatedColumns = []

    if (editingColumn) {
      // Rename existing column
      updatedColumns = currentColumns.map((col) =>
        col.id === editingColumn.id ? { ...col, name, color } : col
      )
    } else {
      // Add new column
      const newColId = `col-${Date.now()}`
      updatedColumns = [
        ...currentColumns,
        {
          id: newColId,
          name,
          color,
          order: currentColumns.length,
        },
      ]
    }

    await updateBoardColumns(boardId, updatedColumns)
  }

  const handleDeleteColumnRequest = (column) => {
    // Check if column contains any tasks
    const columnTasks = tasks.filter((t) => t.columnId === column.id)
    if (columnTasks.length > 0) {
      alert(
        `Cannot delete panel "${column.name}" because it contains ${columnTasks.length} task(s). Please move or delete all tasks inside this panel first.`
      )
      return
    }
    setDeleteColumnTarget(column)
  }

  const handleConfirmDeleteColumn = async () => {
    if (!deleteColumnTarget) return
    setDeletingColumn(true)
    try {
      const updatedColumns = (board.columns || []).filter(
        (col) => col.id !== deleteColumnTarget.id
      )
      await updateBoardColumns(boardId, updatedColumns)
      setDeleteColumnTarget(null)
    } catch (err) {
      console.error('Error deleting panel:', err)
      alert('Failed to delete panel. Please try again.')
    } finally {
      setDeletingColumn(false)
    }
  }

  const clearFilters = () => {
    setSearchQuery('')
    setFilterAssignee('all')
    setFilterPriority('all')
    setFilterLabel('all')
  }

  const hasActiveFilters =
    searchQuery || filterAssignee !== 'all' || filterPriority !== 'all' || filterLabel !== 'all'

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

  if (!board) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Header />
        <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)]">
          <p className="text-gray-500 dark:text-gray-400 mb-4">Board not found</p>
          <Button onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={18} />
            Back to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
      <Header />

      {/* Board header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          {/* Left: Back + Board title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex-shrink-0"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                {board.name}
              </h1>
              {board.description && (
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                  {board.description}
                </p>
              )}
            </div>
          </div>

          {/* Right: Search + Filter */}
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks..."
                className="pl-9 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all w-40 sm:w-56"
              />
            </div>

            {/* Filter toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                showFilters || hasActiveFilters
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <Filter size={16} />
              <span className="hidden sm:block">Filter</span>
              {hasActiveFilters && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-xs">
                  {[searchQuery, filterAssignee !== 'all', filterPriority !== 'all', filterLabel !== 'all'].filter(Boolean).length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Filter panel */}
        {showFilters && (
          <div className="mt-4 flex flex-wrap items-center gap-3 pb-1">
            {/* Assignee filter */}
            <div className="flex items-center gap-2">
              <UserIcon size={14} className="text-gray-400" />
              <select
                value={filterAssignee}
                onChange={(e) => setFilterAssignee(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="all">All Assignees</option>
                <option value="unassigned">Unassigned</option>
                {allUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority filter */}
            <div className="flex items-center gap-2">
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="all">All Priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Label filter */}
            {allLabels.length > 0 && (
              <div className="flex items-center gap-2">
                <TagIcon size={14} className="text-gray-400" />
                <select
                  value={filterLabel}
                  onChange={(e) => setFilterLabel(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                >
                  <option value="all">All Labels</option>
                  {allLabels.map((label) => (
                    <option key={label.id} value={label.id}>
                      {label.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Clear filters */}
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <X size={14} />
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Board content (columns) */}
      <div className="flex-1 board-scroll p-4 sm:p-6">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-5 h-full items-start">
            {board.columns?.map((column) => (
              <Column
                key={column.id}
                column={column}
                tasks={tasksByColumn[column.id] || []}
                currentUser={user}
                canManageColumn={canManageColumns}
                onEditTask={handleEditTask}
                onDeleteTask={setDeleteTarget}
                onAddTask={handleAddTask}
                onRenameColumn={handleOpenRenameColumn}
                onDeleteColumn={handleDeleteColumnRequest}
              />
            ))}

            {/* Add Panel Button for Admins / Owners */}
            {canManageColumns && (
              <button
                onClick={handleOpenAddColumn}
                className="flex items-center justify-center gap-2 w-72 sm:w-80 flex-shrink-0 py-4 px-6 bg-white/60 dark:bg-gray-900/40 hover:bg-white dark:hover:bg-gray-900 border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 rounded-2xl font-semibold text-sm transition-all shadow-sm group"
              >
                <Plus size={18} className="group-hover:scale-110 transition-transform" />
                <span>Add New Panel</span>
              </button>
            )}
          </div>

          {/* Drag overlay */}
          <DragOverlay>
            {activeTask ? (
              <TaskCard
                task={activeTask}
                currentUser={user}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Task Modal */}
      <TaskModal
        isOpen={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false)
          setEditingTask(null)
        }}
        onSave={handleSaveTask}
        onDelete={setDeleteTarget}
        task={editingTask}
        currentUser={user}
        allUsers={allUsers}
        boardColumns={board.columns}
        defaultColumnId={defaultColumnId}
      />

      {/* Column / Panel Modal (Add / Rename) */}
      <ColumnModal
        isOpen={columnModalOpen}
        onClose={() => {
          setColumnModalOpen(false)
          setEditingColumn(null)
        }}
        onSave={handleSaveColumn}
        column={editingColumn}
      />

      {/* Task Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmText="Delete Task"
        loading={deleting}
      />

      {/* Panel Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteColumnTarget}
        onClose={() => setDeleteColumnTarget(null)}
        onConfirm={handleConfirmDeleteColumn}
        title="Delete Panel"
        message={`Are you sure you want to delete panel "${deleteColumnTarget?.name}"? Since it contains 0 tasks, this action will remove the panel permanently.`}
        confirmText="Delete Panel"
        loading={deletingColumn}
      />
    </div>
  )
}