/**
 * ColumnModal - Create or rename a panel / column
 */

import { useState, useEffect } from 'react'
import { Plus, Edit2, Tag } from 'lucide-react'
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
}) {
  const isEditMode = !!column

  const [name, setName] = useState('')
  const [color, setColor] = useState(COLUMN_COLORS[0].value)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (column) {
      setName(column.name || '')
      setColor(column.color || COLUMN_COLORS[0].value)
    } else {
      setName('')
      setColor(COLUMN_COLORS[1].value) // Default to blue for new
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
      title={isEditMode ? 'Rename Panel' : 'Add New Panel'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
            Panel Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
            placeholder="e.g. In Testing, Backlog, Released..."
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

        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <Button variant="secondary" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={!name.trim()}>
            {isEditMode ? <Edit2 size={16} /> : <Plus size={16} />}
            {isEditMode ? 'Save Changes' : 'Add Panel'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
