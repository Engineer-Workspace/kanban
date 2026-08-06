/**
 * Column - Kanban board column / story panel that holds task cards
 * Acts as a droppable area for drag-and-drop
 */

import { useState, useRef, useEffect } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus, Edit2, Trash2, MoreVertical, Clock } from 'lucide-react'
import TaskCard from './TaskCard'

const DEFAULT_COLUMN_COLORS = {
  'col-todo': 'bg-gray-400',
  'col-inprogress': 'bg-blue-500',
  'col-review': 'bg-amber-500',
  'col-done': 'bg-green-500',
}

export default function Column({
  column,
  tasks,
  columns = [],
  currentUser,
  canManageColumn = false,
  onEditTask,
  onDeleteTask,
  onAddTask,
  onRenameColumn,
  onDeleteColumn,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  })

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  const taskIds = tasks.map((t) => t.id)
  const dotColor = column.color || DEFAULT_COLUMN_COLORS[column.id] || 'bg-blue-500'
  const hasTasks = tasks.length > 0
  const isTracking = column.trackDeadline !== false

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div className="flex flex-col w-72 sm:w-80 flex-shrink-0 bg-gray-100 dark:bg-gray-900/60 rounded-2xl border border-gray-200/80 dark:border-gray-800 max-h-full transition-all">
      {/* Column header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200/80 dark:border-gray-800">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-3 h-3 rounded-full flex-shrink-0 ${dotColor}`} />
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100 truncate">
            {column.name}
          </h3>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-200/70 dark:bg-gray-800 text-gray-600 dark:text-gray-300 flex-shrink-0">
            {tasks.length}
          </span>
          {/* Tracking indicator badge */}
          {isTracking ? (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex-shrink-0"
              title="Deadline Tracking Enabled"
            >
              <Clock size={10} className="animate-pulse" /> On
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-200/60 dark:bg-gray-800 text-gray-500 dark:text-gray-400 flex-shrink-0"
              title="Deadline Tracking Disabled"
            >
              Off
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* Add task icon button */}
          <button
            onClick={() => onAddTask(column.id)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200/70 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors"
            title="Add task to this panel"
          >
            <Plus size={18} />
          </button>

          {/* Admin / Owner Column Options Menu */}
          {canManageColumn && (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-200/70 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors"
                title="Panel settings"
              >
                <MoreVertical size={16} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-gray-900 rounded-xl shadow-xl border border-gray-100 dark:border-gray-800 py-1.5 z-30 animate-fade-in">
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      if (onRenameColumn) onRenameColumn(column)
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    <Edit2 size={14} className="text-blue-500" />
                    Edit Story / Settings
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      if (!hasTasks && onDeleteColumn) {
                        onDeleteColumn(column)
                      }
                    }}
                    disabled={hasTasks}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium transition-colors ${
                      hasTasks
                        ? 'text-gray-400 dark:text-gray-600 cursor-not-allowed bg-gray-50/50 dark:bg-gray-800/30'
                        : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                    }`}
                    title={
                      hasTasks
                        ? 'Cannot delete panel containing active tasks. Move or delete tasks first.'
                        : 'Delete panel'
                    }
                  >
                    <Trash2 size={14} />
                    <span>Delete Panel</span>
                    {hasTasks && (
                      <span className="ml-auto text-[10px] uppercase font-semibold text-amber-500 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded">
                        Not Empty
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tasks area (droppable) */}
      <div
        ref={setNodeRef}
        className={`column-task-list flex-1 overflow-y-auto p-2.5 min-h-[100px] transition-colors ${
          isOver ? 'dnd-over' : ''
        }`}
      >
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              columns={columns}
              currentUser={currentUser}
              onEdit={onEditTask}
              onDelete={onDeleteTask}
            />
          ))}
        </SortableContext>

        {/* Empty state */}
        {tasks.length === 0 && (
          <button
            onClick={() => onAddTask(column.id)}
            className="w-full py-8 text-center text-sm text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/30 rounded-lg transition-colors border-2 border-dashed border-gray-200 dark:border-gray-700"
          >
            <Plus size={20} className="mx-auto mb-1" />
            <span>Add a task</span>
          </button>
        )}
      </div>

      {/* Add task button at bottom */}
      {tasks.length > 0 && (
        <button
          onClick={() => onAddTask(column.id)}
          className="flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/30 border-t border-gray-200 dark:border-gray-700 transition-colors"
        >
          <Plus size={16} />
          Add Task
        </button>
      )}
    </div>
  )
}