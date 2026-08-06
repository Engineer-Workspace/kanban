/**
 * ColumnModal - Create or rename a panel / story column
 * Includes "Track Deadline" toggle switch (editable by story creator alone or admin)
 */

import { useState, useEffect } from 'react'
import { Plus, Edit2, Clock, Lock } from 'lucide-react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'

const COLUMN_COLORS = [
  { name: 'Gray', value: 'bg-gray-400', hex: '#9ca3af' },
  { name: 'Blue', value: 'bg-blue-500', hex: '#3b82f6' },
  { name: 'Amber', value: 'bg-amber-500', hex: '#f59e0b' },
  { name: 'Green', value: 'bg-green-500', hex: '#10b981' },
  { name: 'Purple', value: 'bg-purple-500', hex: '#8b5cf6' },
  { name: 'Rose', value: 'bg-rose-500', hex: '#f43f5e' },
  { name: 'Cyan', value: 'bg-cyan-500', hex: '#06b6d4' },
  { name: 'Indigo', value: 'bg-indigo-500', hex: '#6366f1' },
]

export default function ColumnModal({
  isOpen,
  onClose,
  onSave,
  column = null, // null = add mode, object = edit mode
  currentUser = null,
  board = null,
}) {
  const isEditMode = !!column

  const [name, setName] = useState('')
  const [color, setColor] = useState(COLUMN_COLORS[0].value)
  const [trackDeadline, setTrackDeadline] = useState(true)
  const [saving, setSaving] = useState(false)

  // Check if current user is creator of this story or board admin/owner
  const canToggleTracking = (() => {
    if (!isEditMode) return true // New story creation: creator can set tracking
    if (!currentUser) return false
    if (currentUser.role === 'admin' || board?.createdById === currentUser.uid) return true
    if (column?.createdById && column.createdById === currentUser.uid) return true
    // Fallback: if no createdById was set on legacy column, allow editing
    if (!column?.createdById) return true
    return false
  })()

  useEffect(() => {
    if (column) {
      setName(column.name || '')
      setColor(column.color || COLUMN_COLORS[0].value)
      setTrackDeadline(column.trackDeadline !== false) // default true
    } else {
      setName('')
      setColor(COLUMN_COLORS[1].value) // Default to blue for new
      setTrackDeadline(true)
    }
  }, [column, isOpen])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return

    setSaving(true)
    try {
      await onSave({
        name: name.trim(),
        color,
        trackDeadline,
        createdById: column?.createdById || currentUser?.uid || null,
      })
      onClose()
    } catch (err) {
      console.error('Error saving column:', err)
      alert('Failed to save panel. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? 'Edit Story / Panel' : 'Add New Story / Panel'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Story / Panel Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
            placeholder="e.g. Sprint Feature, In Review, Backlog..."
            autoFocus
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-2">
            Panel Color Theme
          </label>
          <div className="grid grid-cols-4 gap-2.5">
            {COLUMN_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor(c.value)}
                className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all text-xs font-medium ${
                  color === c.value
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                    : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <span className={`w-3.5 h-3.5 rounded-full ${c.value}`} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Track Deadline Option Toggle */}
        <div className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock className="text-blue-600 dark:text-blue-400" size={18} />
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                  Track Deadline for this Story
                  {!canToggleTracking && (
                    <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 px-1.5 py-0.5 rounded font-normal">
                      <Lock size={10} /> Story Creator Alone
                    </span>
                  )}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Enable live countdown timers, overdue tracking, and prompt for deadlines on task drop.
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0">
              <input
                type="checkbox"
                checked={trackDeadline}
                onChange={(e) => canToggleTracking && setTrackDeadline(e.target.checked)}
                disabled={!canToggleTracking}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-500/30 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:after:border-gray-600 peer-checked:bg-blue-600 peer-disabled:opacity-50"></div>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <Button variant="secondary" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={!name.trim()}>
            {isEditMode ? <Edit2 size={16} /> : <Plus size={16} />}
            {isEditMode ? 'Save Changes' : 'Add Story / Panel'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
