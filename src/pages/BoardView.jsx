/**
 * BoardView - Main Kanban board page with drag & drop
 * Features story-level deadline tracking, mandatory deadline prompt on move,
 * color-coded deadline status filter, and live countdown timers.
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
  Clock,
  Plus,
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
  toTimestamp,
} from '../lib/firestore'
import { canDragTask, canDeleteTask, canEditBoard, ROLE_LABELS, ROLE_COLORS } from '../lib/rbac'
import Header from '../components/layout/Header'
import Column from '../components/board/Column'
import TaskCard from '../components/board/TaskCard'
import TaskModal from '../components/board/TaskModal'
import ColumnModal from '../components/board/ColumnModal'
import DeadlinePromptModal from '../components/board/DeadlinePromptModal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Button from '../components/ui/Button'
import {
  getDeadlineStatus,
  DEADLINE_CATEGORIES,
  useDeadlineTicker,
} from '../lib/deadlineUtils'

export default function BoardView() {
  const { boardId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const tick = useDeadlineTicker()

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
  const [filterDeadline, setFilterDeadline] = useState('all')
  const [showFilters, setShowFilters] = useState(false)

  // Task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [defaultColumnId, setDefaultColumnId] = useState('')

  // Deadline Prompt state for drag interception
  const [deadlinePromptOpen, setDeadlinePromptOpen] = useState(false)
  const [pendingTaskMove, setPendingTaskMove] = useState(null)
  // Store original tasks snapshot for rollback on cancellation
  const [originalTasksSnapshot, setOriginalTasksSnapshot] = useState(null)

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

  // Subscribe to all users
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

  // Filter tasks dynamically (including deadline status)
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

      // Deadline Status Filter (Overdue, Deadline Day, Near Deadline, Normal)
      if (filterDeadline !== 'all') {
        const status = getDeadlineStatus(task, board?.columns, tick)
        if (status !== filterDeadline) {
          return false
        }
      }

      return true
    })
  }, [tasks, searchQuery, filterAssignee, filterPriority, filterLabel, filterDeadline, board?.columns, tick])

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
    // Save snapshot of tasks for rollback if canceled
    setOriginalTasksSnapshot([...tasks])
  }, [tasks])

  // Handle drag over (for cross-column movement)
  const handleDragOver = useCallback((event) => {
    const { active, over } = event
    if (!over) return

    const activeId = active.id
    const overId = over.id

    const activeTaskItem = tasks.find((t) => t.id === activeId)
    if (!activeTaskItem) return

    if (!canDragTask(user, activeTaskItem)) return

    const overColumn = board?.columns?.find((c) => c.id === overId)
    const overTask = tasks.find((t) => t.id === overId)

    let targetColumnId = activeTaskItem.columnId
    if (overColumn) {
      targetColumnId = overColumn.id
    } else if (overTask && overTask.columnId !== activeTaskItem.columnId) {
      targetColumnId = overTask.columnId
    }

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

    if (!canDragTask(user, activeTaskItem)) return

    const overColumn = board?.columns?.find((c) => c.id === overId)
    const overTask = tasks.find((t) => t.id === overId)

    let targetColumnId = activeTaskItem.columnId
    if (overColumn) {
      targetColumnId = overColumn.id
    } else if (overTask) {
      targetColumnId = overTask.columnId
    }

    const targetColumn = board?.columns?.find((c) => c.id === targetColumnId)

    // Calculate new order
    const columnTasks = tasks
      .filter((t) => t.columnId === targetColumnId && t.id !== activeId)
      .sort((a, b) => (a.order || 0) - (b.order || 0))

    let newOrder
    if (overTask && overTask.id !== activeId) {
      const overIndex = columnTasks.findIndex((t) => t.id === overTask.id)
      if (overIndex === -1) {
        newOrder = columnTasks.length
      } else {
        newOrder = columnTasks[overIndex].order
        for (let i = overIndex; i < columnTasks.length; i++) {
          columnTasks[i].order = columnTasks[i].order + 1
        }
      }
    } else {
      newOrder = columnTasks.length
    }

    // CHECK: If target column has trackDeadline enabled AND task does NOT have a dueDate
    const isTargetTracking = targetColumn?.trackDeadline !== false
    if (isTargetTracking && !activeTaskItem.dueDate) {
      // Pause move & open DeadlinePromptModal
      setPendingTaskMove({
        task: activeTaskItem,
        targetColumn,
        targetColumnId,
        newOrder,
        columnTasks,
      })
      setDeadlinePromptOpen(true)
      return
    }

    // Standard task move commit
    await commitTaskMove(activeTaskItem.id, targetColumnId, newOrder, columnTasks)
  }, [tasks, board, user])

  // Helper: Commit task move to Firestore
  const commitTaskMove = async (taskId, targetColumnId, newOrder, columnTasks, newDueDate = null) => {
    // Update local state
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, columnId: targetColumnId, order: newOrder, ...(newDueDate ? { dueDate: newDueDate } : {}) }
          : t
      )
    )

    try {
      if (newDueDate) {
        await updateTask(taskId, { dueDate: toTimestamp(newDueDate), columnId: targetColumnId, order: newOrder })
      } else {
        await moveTask(taskId, targetColumnId, newOrder)
      }

      const tasksToUpdate = columnTasks
        .filter((t) => t.order !== tasks.find((orig) => orig.id === t.id)?.order)
        .map((t) => ({ id: t.id, order: t.order, columnId: targetColumnId }))

      if (tasksToUpdate.length > 0) {
        await reorderTasks(tasksToUpdate)
      }
    } catch (err) {
      console.error('Error moving task:', err)
      if (originalTasksSnapshot) {
        setTasks(originalTasksSnapshot)
      }
    } finally {
      setOriginalTasksSnapshot(null)
      setPendingTaskMove(null)
    }
  }

  // Handle Deadline Prompt Confirmation
  const handleConfirmDeadlinePrompt = async (selectedDueDate) => {
    if (!pendingTaskMove) return
    const { task, targetColumnId, newOrder, columnTasks } = pendingTaskMove
    setDeadlinePromptOpen(false)
    await commitTaskMove(task.id, targetColumnId, newOrder, columnTasks, selectedDueDate)
  }

  // Handle Deadline Prompt Cancellation (Rollback optimistically moved tasks)
  const handleCancelDeadlinePrompt = () => {
    setDeadlinePromptOpen(false)
    if (originalTasksSnapshot) {
      setTasks(originalTasksSnapshot) // Rollback local state
    }
    setOriginalTasksSnapshot(null)
    setPendingTaskMove(null)
  }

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
      await updateTask(editingTask.id, taskData)
    } else {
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

  const handleSaveColumn = async ({ name, color, trackDeadline, createdById }) => {
    const currentColumns = board.columns || []
    let updatedColumns = []

    if (editingColumn) {
      updatedColumns = currentColumns.map((col) =>
        col.id === editingColumn.id
          ? { ...col, name, color, trackDeadline, createdById: col.createdById || createdById || user.uid }
          : col
      )
    } else {
      const newColId = `col-${Date.now()}`
      updatedColumns = [
        ...currentColumns,
        {
          id: newColId,
          name,
          color,
          trackDeadline,
          createdById: user.uid,
          order: currentColumns.length,
        },
      ]
    }

    await updateBoardColumns(boardId, updatedColumns)
  }

  const handleDeleteColumnRequest = (column) => {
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
    setFilterDeadline('all')
  }

  const hasActiveFilters =
    searchQuery || filterAssignee !== 'all' || filterPriority !== 'all' || filterLabel !== 'all' || filterDeadline !== 'all'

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
                  {[searchQuery, filterAssignee !== 'all', filterPriority !== 'all', filterLabel !== 'all', filterDeadline !== 'all'].filter(Boolean).length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Filter panel */}
        {showFilters && (
          <div className="mt-4 flex flex-wrap items-center gap-3 pb-1">
            {/* Deadline Status Filter */}
            <div className="flex items-center gap-2">
              <Clock size={14} className="text-blue-500" />
              <select
                value={filterDeadline}
                onChange={(e) => setFilterDeadline(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="all">All Deadline Statuses</option>
                <option value={DEADLINE_CATEGORIES.OVERDUE}>🔴 Overdue Work</option>
                <option value={DEADLINE_CATEGORIES.DEADLINE_DAY}>🟠 Deadline Day Work</option>
                <option value={DEADLINE_CATEGORIES.NEAR_DEADLINE}>🟡 Near Deadline Work</option>
                <option value={DEADLINE_CATEGORIES.NORMAL}>🟢 Normal Day Work</option>
              </select>
            </div>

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
                columns={board.columns}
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
                <span>Add New Story / Panel</span>
              </button>
            )}
          </div>

          {/* Drag overlay */}
          <DragOverlay>
            {activeTask ? (
              <TaskCard
                task={activeTask}
                columns={board.columns}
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

      {/* Column / Panel Modal (Add / Edit) */}
      <ColumnModal
        isOpen={columnModalOpen}
        onClose={() => {
          setColumnModalOpen(false)
          setEditingColumn(null)
        }}
        onSave={handleSaveColumn}
        column={editingColumn}
        currentUser={user}
        board={board}
      />

      {/* Deadline Prompt Modal for Drag Interception */}
      <DeadlinePromptModal
        isOpen={deadlinePromptOpen}
        task={pendingTaskMove?.task}
        targetColumn={pendingTaskMove?.targetColumn}
        onConfirm={handleConfirmDeadlinePrompt}
        onCancel={handleCancelDeadlinePrompt}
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