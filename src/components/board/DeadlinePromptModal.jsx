/**
 * DeadlinePromptModal.jsx
 * Modal dialog presented when a task is moved to a story with Track Deadline enabled
 * but does not have a deadline set.
 * Includes rollback on cancellation to prevent optimistic state desync.
 */

import { useState, useEffect } from 'react'
import { Calendar, Clock, AlertCircle } from 'lucide-react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'

export default function DeadlinePromptModal({
  isOpen,
  task,
  targetColumn,
  onConfirm,
  onCancel,
}) {
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('18:30')
  const [submitting, setSubmitting] = useState(false)

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      // Default to tomorrow 18:30
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      setDueDate(tomorrow.toISOString().split('T')[0])
      setDueTime('18:30')
    }
  }, [isOpen])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!dueDate) return

    setSubmitting(true)
    try {
      // Combine date and time
      const [hours, minutes] = dueTime.split(':')
      const targetDate = new Date(dueDate)
      targetDate.setHours(parseInt(hours || '18', 10), parseInt(minutes || '30', 10), 0, 0)

      await onConfirm(targetDate)
    } catch (err) {
      console.error('Error setting deadline for task:', err)
      alert('Failed to update task deadline. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title="Deadline Required for Story"
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs sm:text-sm">
          <AlertCircle size={20} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Story "{targetColumn?.name}" has Deadline Tracking enabled.
            </p>
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
              Please specify a deadline for <span className="font-semibold text-gray-900 dark:text-white">"{task?.title}"</span> to move it into this story.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1.5">
            <Calendar size={14} className="text-blue-500" />
            Due Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1.5">
            <Clock size={14} className="text-blue-500" />
            Due Time
          </label>
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800 text-gray-900 dark:text-white focus:bg-white dark:focus:bg-gray-800 focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm"
          />
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <Button variant="secondary" onClick={onCancel} type="button">
            Cancel Move
          </Button>
          <Button type="submit" loading={submitting} disabled={!dueDate}>
            Set Deadline & Move Task
          </Button>
        </div>
      </form>
    </Modal>
  )
}
