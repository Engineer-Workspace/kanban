/**
 * TaskCard - Individual task card with drag-and-drop support
 * Shows task title, labels, due date, assignee, subtask progress
 */

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Calendar,
  CheckSquare,
  Square,
  GripVertical,
  AlertCircle,
  User,
} from 'lucide-react'
import { toDate } from '../../lib/firestore'
import { canDragTask, canEditTask, canDeleteTask, ROLE_COLORS, ROLE_LABELS } from '../../lib/rbac'

const PRIORITY_COLORS = {
  low: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  medium: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300',
  high: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300',
  urgent: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300',
}

const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export default function TaskCard({ task, currentUser, onEdit, onDelete, isOverlay }) {
  const canDrag = canDragTask(currentUser, task)
  const canEdit = canEditTask(currentUser, task)
  const canDelete = canDeleteTask(currentUser, task)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !canDrag,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const dueDate = toDate(task.dueDate)
  const isOverdue = dueDate && dueDate < new Date() && task.columnId !== 'col-done'
  const isDueSoon =
    dueDate &&
    !isOverdue &&
    dueDate.getTime() - new Date().getTime() < 3 * 24 * 60 * 60 * 1000 // 3 days

  const completedSubtasks = task.subtasks?.filter((s) => s.completed)?.length || 0
  const totalSubtasks = task.subtasks?.length || 0

  const assigneeColor = task.assignedToRole ? ROLE_COLORS[task.assignedToRole] : null

  // Don't render drag handle if overlay (drag preview)
  if (isOverlay) {
    return (
      <div className="task-card bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-3 cursor-grabbing">
        <CardContent
          task={task}
          dueDate={dueDate}
          isOverdue={isOverdue}
          isDueSoon={isDueSoon}
          completedSubtasks={completedSubtasks}
          totalSubtasks={totalSubtasks}
          assigneeColor={assigneeColor}
        />
      </div>
    )
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`task-card group bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-3 ${
        canDrag ? 'cursor-grab' : 'cursor-default'
      } ${isDragging ? 'dragging' : ''}`}
      onClick={() => canEdit && onEdit(task)}
    >
      <div className="flex items-start gap-2">
        {/* Drag handle */}
        {canDrag && (
          <button
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="mt-0.5 text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 cursor-grab active:cursor-grabbing touch-none"
          >
            <GripVertical size={16} />
          </button>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          <CardContent
            task={task}
            dueDate={dueDate}
            isOverdue={isOverdue}
            isDueSoon={isDueSoon}
            completedSubtasks={completedSubtasks}
            totalSubtasks={totalSubtasks}
            assigneeColor={assigneeColor}
          />
        </div>
      </div>

      {/* Action buttons (show on hover) */}
      {(canEdit || canDelete) && (
        <div className="flex items-center gap-1 mt-2 pt-2 border-t border-gray-100 dark:border-gray-700 opacity-0 group-hover:opacity-100 transition-opacity">
          {canEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onEdit(task)
              }}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              Edit
            </button>
          )}
          {canEdit && canDelete && <span className="text-gray-300 dark:text-gray-600">·</span>}
          {canDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onDelete(task)
              }}
              className="text-xs text-red-600 dark:text-red-400 hover:underline"
            >
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Card content (shared between normal and overlay render)
 */
function CardContent({
  task,
  dueDate,
  isOverdue,
  isDueSoon,
  completedSubtasks,
  totalSubtasks,
  assigneeColor,
}) {
  return (
    <>
      {/* Priority indicator */}
      {task.priority && task.priority !== 'low' && (
        <div className="flex items-center gap-1 mb-1.5">
          <span
            className={`px-1.5 py-0.5 rounded text-xs font-medium ${PRIORITY_COLORS[task.priority]}`}
          >
            {PRIORITY_LABELS[task.priority]}
          </span>
        </div>
      )}

      {/* Title */}
      <p className="text-sm font-medium text-gray-900 dark:text-white mb-2 break-words">
        {task.title}
      </p>

      {/* Labels */}
      {task.labels?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.labels.map((label) => (
            <span
              key={label.id}
              className="label-badge"
              style={{
                backgroundColor: `${label.color}20`,
                color: label.color,
              }}
            >
              {label.name}
            </span>
          ))}
        </div>
      )}

      {/* Subtask progress */}
      {totalSubtasks > 0 && (
        <div className="flex items-center gap-1.5 mb-2 text-xs text-gray-500 dark:text-gray-400">
          {completedSubtasks === totalSubtasks ? (
            <CheckSquare size={14} className="text-green-500" />
          ) : (
            <Square size={14} />
          )}
          <span>
            {completedSubtasks}/{totalSubtasks} subtasks
          </span>
        </div>
      )}

      {/* Footer: due date + assignee */}
      <div className="flex items-center justify-between gap-2 mt-2">
        {/* Due date */}
        {dueDate && (
          <span
            className={`flex items-center gap-1 text-xs ${
              isOverdue
                ? 'text-red-600 dark:text-red-400 font-medium'
                : isDueSoon
                ? 'text-orange-600 dark:text-orange-400'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {isOverdue ? <AlertCircle size={12} /> : <Calendar size={12} />}
            {dueDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        )}

        {/* Assignee */}
        {task.assignedToName && (
          <div className="flex items-center gap-1.5 ml-auto">
            <div
              className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-medium"
              title={task.assignedToName}
            >
              {task.assignedToName.charAt(0).toUpperCase()}
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:block">
              {task.assignedToName}
            </span>
            {task.assignedToRole && assigneeColor && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${assigneeColor.dot}`}
                title={ROLE_LABELS[task.assignedToRole]}
              />
            )}
          </div>
        )}
      </div>
    </>
  )
}