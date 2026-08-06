/**
 * TaskModal - Create or edit a task
 * Fields: title, description, assignee, due date, priority, labels, subtasks
 */

import { useState, useEffect } from 'react'
import { Plus, Trash2, X, Tag, CheckSquare, Square } from 'lucide-react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { getAssignableUsers, ROLE_LABELS, canEditTask } from '../../lib/rbac'
import { toTimestamp, toDate } from '../../lib/firestore'
import LiveDeadlineTimer from './LiveDeadlineTimer'

const LABEL_COLORS = [
  '#3b82f6', // blue
  '#ef4444', // red
  '#10b981', // green
  '#f59e0b', // amber
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#6366f1', // indigo
]

const PRIORITIES = [
  { value: 'low', label: 'Low', color: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300' },
  { value: 'medium', label: 'Medium', color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300' },
  { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300' },
  { value: 'urgent', label: 'Urgent', color: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300' },
]

const formatDateTimeLocal = (date) => {
  const d = toDate(date)
  if (!d || isNaN(d.getTime())) return ''
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  
  let hours = d.getHours()
  let minutes = d.getMinutes()
  if (hours === 0 && minutes === 0 && d.getSeconds() === 0) {
    hours = 18
    minutes = 30
  }
  
  const hStr = String(hours).padStart(2, '0')
  const mStr = String(minutes).padStart(2, '0')
  return `${year}-${month}-${day}T${hStr}:${mStr}`
}

export default function TaskModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  task = null, // null = create mode, object = edit mode
  currentUser,
  allUsers,
  boardColumns,
  defaultColumnId,
}) {
  const isEditMode = !!task
  const canEdit = isEditMode ? canEditTask(currentUser, task) : true

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [columnId, setColumnId] = useState(defaultColumnId || '')
  const [assignedToId, setAssignedToId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('18:30')
  const [priority, setPriority] = useState('medium')
  const [labels, setLabels] = useState([])
  const [subtasks, setSubtasks] = useState([])
  const [newSubtask, setNewSubtask] = useState('')
  const [newLabelName, setNewLabelName] = useState('')
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLORS[0])
  const [saving, setSaving] = useState(false)

  // Populate form when editing
  useEffect(() => {
    if (task) {
      setTitle(task.title || '')
      setDescription(task.description || '')
      setColumnId(task.columnId || defaultColumnId || '')
      setAssignedToId(task.assignedToId || '')
      
      const d = toDate(task.dueDate)
      if (d && !isNaN(d.getTime())) {
        const year = d.getFullYear()
        const month = String(d.getMonth() + 1).padStart(2, '0')
        const day = String(d.getDate()).padStart(2, '0')
        const hours = String(d.getHours()).padStart(2, '0')
        const minutes = String(d.getMinutes()).padStart(2, '0')
        setDueDate(`${year}-${month}-${day}`)
        setDueTime(`${hours}:${minutes}`)
      } else {
        setDueDate('')
        setDueTime('18:30')
      }

      setPriority(task.priority || 'medium')
      setLabels(task.labels || [])
      setSubtasks(task.subtasks || [])
    } else {
      // Reset for create mode
      setTitle('')
      setDescription('')
      setColumnId(defaultColumnId || boardColumns?.[0]?.id || '')
      setAssignedToId(currentUser?.uid || '')
      setDueDate('')
      setDueTime('18:30')
      setPriority('medium')
      setLabels([])
      setSubtasks([])
    }
    setNewSubtask('')
    setNewLabelName('')
    setNewLabelColor(LABEL_COLORS[0])
  }, [task, isOpen, defaultColumnId, currentUser, boardColumns])

  const assignableUsers = getAssignableUsers(currentUser?.role, allUsers)

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return
    setSubtasks((prev) => [
      ...prev,
      { id: `st-${Date.now()}`, title: newSubtask.trim(), completed: false },
    ])
    setNewSubtask('')
  }

  const handleToggleSubtask = (id) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s))
    )
  }

  const handleDeleteSubtask = (id) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== id))
  }

  const handleAddLabel = () => {
    if (!newLabelName.trim()) return
    setLabels((prev) => [
      ...prev,
      { id: `lb-${Date.now()}`, name: newLabelName.trim(), color: newLabelColor },
    ])
    setNewLabelName('')
  }

  const handleDeleteLabel = (id) => {
    setLabels((prev) => prev.filter((l) => l.id !== id))
  }

  const handleSave = async () => {
    if (!title.trim()) return

    setSaving(true)
    const assignee = allUsers.find((u) => u.uid === assignedToId)

    const targetColId = columnId || defaultColumnId || boardColumns?.[0]?.id

    let targetDueDate = null
    if (dueDate) {
      const [hours, minutes] = (dueTime || '18:30').split(':')
      const d = new Date(dueDate)
      d.setHours(parseInt(hours || '18', 10), parseInt(minutes || '30', 10), 0, 0)
      targetDueDate = d
    }

    const taskData = {
      title: title.trim(),
      description: description.trim(),
      columnId: targetColId,
      assignedToId: assignedToId || null,
      assignedToName: assignee?.displayName || null,
      assignedToRole: assignee?.role || null,
      dueDate: toTimestamp(targetDueDate),
      priority,
      labels,
      subtasks,
    }

    try {
      await onSave(taskData)
      onClose()
    } catch (err) {
      console.error('Error saving task:', err)
      alert('Failed to save task. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? 'Edit Task' : 'Create Task'}
      size="lg"
    >
      <div className="space-y-5">
        {/* Live Deadline Badge if editing */}
        {isEditMode && task?.dueDate && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Live Deadline Status:</span>
            <LiveDeadlineTimer task={task} columns={boardColumns} size="normal" />
          </div>
        )}

        {/* Title */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={!canEdit}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm disabled:opacity-60"
            placeholder="Task title..."
            autoFocus
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!canEdit}
            rows={3}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm resize-none disabled:opacity-60"
            placeholder="Add more details about this task..."
          />
        </div>

        {/* Two-column layout for smaller fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Column */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Column
            </label>
            <select
              value={columnId}
              onChange={(e) => setColumnId(e.target.value)}
              disabled={!canEdit}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm disabled:opacity-60"
            >
              {boardColumns?.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              disabled={!canEdit}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm disabled:opacity-60"
            >
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Assignee */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
              Assign To
            </label>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              disabled={!canEdit}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm disabled:opacity-60"
            >
              <option value="">Unassigned</option>
              {assignableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName} {u.uid === currentUser?.uid ? '(You)' : ''}
                  {u.role ? ` — ${ROLE_LABELS[u.role]}` : ''}
                </option>
              ))}
            </select>
            {assignableUsers.length === 0 && (
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                No users available to assign
              </p>
            )}
          </div>

          {/* Due Date & Time */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1">
                <Tag size={12} className="hidden sm:inline" /> Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={!canEdit}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1">
                Due Time
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                disabled={!canEdit}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        {/* Labels */}
        {canEdit && (
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Labels
            </label>

            {/* Existing labels */}
            {labels.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {labels.map((label) => (
                  <span
                    key={label.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium"
                    style={{ backgroundColor: `${label.color}20`, color: label.color }}
                  >
                    <Tag size={10} />
                    {label.name}
                    <button
                      onClick={() => handleDeleteLabel(label.id)}
                      className="ml-1 hover:opacity-70"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Add new label */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddLabel())}
                className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="Label name..."
              />
              <div className="flex items-center gap-1">
                {LABEL_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => setNewLabelColor(color)}
                    className={`w-6 h-6 rounded-full transition-transform ${
                      newLabelColor === color ? 'ring-2 ring-offset-2 ring-gray-400 scale-110' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <Button size="sm" variant="secondary" onClick={handleAddLabel} disabled={!newLabelName.trim()}>
                <Plus size={14} />
              </Button>
            </div>
          </div>
        )}

        {/* Subtasks */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Subtasks
            {subtasks.length > 0 && (
              <span className="ml-2 text-xs text-gray-400">
                ({subtasks.filter((s) => s.completed).length}/{subtasks.length} completed)
              </span>
            )}
          </label>

          {/* Subtask list */}
          {subtasks.length > 0 && (
            <div className="space-y-1 mb-3">
              {subtasks.map((subtask) => (
                <div
                  key={subtask.id}
                  className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/30 group"
                >
                  <button
                    onClick={() => canEdit && handleToggleSubtask(subtask.id)}
                    disabled={!canEdit}
                    className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-50"
                  >
                    {subtask.completed ? (
                      <CheckSquare size={18} className="text-green-500" />
                    ) : (
                      <Square size={18} />
                    )}
                  </button>
                  <span
                    className={`flex-1 text-sm ${
                      subtask.completed
                        ? 'line-through text-gray-400 dark:text-gray-500'
                        : 'text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {subtask.title}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => handleDeleteSubtask(subtask.id)}
                      className="text-gray-300 dark:text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Add subtask */}
          {canEdit && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSubtask())}
                className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="Add a subtask..."
              />
              <Button size="sm" variant="secondary" onClick={handleAddSubtask} disabled={!newSubtask.trim()}>
                <Plus size={14} />
              </Button>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
          {/* Delete button (edit mode only) */}
          <div>
            {isEditMode && canEdit && onDelete && (
              <Button variant="danger" onClick={() => onDelete(task)}>
                <Trash2 size={16} />
                Delete
              </Button>
            )}
          </div>

          {/* Save / Cancel */}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            {canEdit && (
              <Button onClick={handleSave} loading={saving} disabled={!title.trim()}>
                {isEditMode ? 'Save Changes' : 'Create Task'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}