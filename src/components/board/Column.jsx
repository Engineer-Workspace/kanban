/**
 * Column - Kanban board column that holds task cards
 * Acts as a droppable area for drag-and-drop
 */

import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus, MoreVertical } from 'lucide-react'
import TaskCard from './TaskCard'

const COLUMN_COLORS = {
  'col-todo': 'bg-gray-400',
  'col-inprogress': 'bg-blue-500',
  'col-review': 'bg-amber-500',
  'col-done': 'bg-green-500',
}

export default function Column({
  column,
  tasks,
  currentUser,
  onEditTask,
  onDeleteTask,
  onAddTask,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
  })

  const taskIds = tasks.map((t) => t.id)
  const dotColor = COLUMN_COLORS[column.id] || 'bg-gray-400'

  return (
    <div className="flex flex-col w-72 sm:w-80 flex-shrink-0 bg-gray-100 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 max-h-full">
      {/* Column header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            {column.name}
          </h3>
          <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={() => onAddTask(column.id)}
          className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          title="Add task"
        >
          <Plus size={18} />
        </button>
      </div>

      {/* Tasks area (droppable) */}
      <div
        ref={setNodeRef}
        className={`flex-1 overflow-y-auto p-2 space-y-2 min-h-[100px] transition-colors ${
          isOver ? 'dnd-over' : ''
        }`}
      >
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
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