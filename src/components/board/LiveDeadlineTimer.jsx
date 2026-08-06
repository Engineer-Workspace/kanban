/**
 * LiveDeadlineTimer.jsx
 * Reusable live countdown timer component with 4-tier category color styling
 */

import React from 'react'
import { Clock, AlertCircle, CheckCircle2 } from 'lucide-react'
import {
  useDeadlineTicker,
  getDeadlineStatus,
  getDeadlineColorConfig,
  formatRemainingTime,
  DEADLINE_CATEGORIES,
} from '../../lib/deadlineUtils'

export default function LiveDeadlineTimer({
  task,
  columns = [],
  showLabel = true,
  size = 'normal', // 'compact' | 'normal' | 'large'
}) {
  const tick = useDeadlineTicker()

  if (!task || !task.dueDate) {
    return null
  }

  const status = getDeadlineStatus(task, columns, tick)
  const config = getDeadlineColorConfig(status)
  const timeInfo = formatRemainingTime(task.dueDate, tick)

  if (status === DEADLINE_CATEGORIES.UNTRACKED) {
    return null
  }

  // Size styling variants
  const sizeClasses = {
    compact: 'text-[11px] px-1.5 py-0.5 gap-1',
    normal: 'text-xs px-2 py-1 gap-1.5',
    large: 'text-sm px-3 py-1.5 gap-2',
  }[size] || 'text-xs px-2 py-1 gap-1.5'

  const iconSize = size === 'compact' ? 12 : size === 'large' ? 16 : 14

  return (
    <div
      className={`inline-flex items-center rounded-md font-medium border transition-all ${config.bg} ${config.text} ${config.border} ${sizeClasses}`}
      title={`${config.label}: ${timeInfo.formattedText}`}
    >
      {status === DEADLINE_CATEGORIES.OVERDUE ? (
        <AlertCircle size={iconSize} className={`${config.iconColor} animate-pulse flex-shrink-0`} />
      ) : status === DEADLINE_CATEGORIES.COMPLETED ? (
        <CheckCircle2 size={iconSize} className={`${config.iconColor} flex-shrink-0`} />
      ) : (
        <Clock size={iconSize} className={`${config.iconColor} animate-pulse flex-shrink-0`} />
      )}

      {showLabel && (
        <span className="font-semibold uppercase tracking-wider text-[10px] opacity-85 mr-0.5">
          {config.badgeText}:
        </span>
      )}

      <span className="font-mono font-medium tracking-tight">
        {timeInfo.formattedText}
      </span>
    </div>
  )
}
