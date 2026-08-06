/**
 * deadlineUtils.js
 * Utility functions and centralized ticker hook for task deadline tracking,
 * category classification, color themes, and live time remaining calculations.
 */

import { useState, useEffect } from 'react'
import { toDate } from './firestore'

/* ============================================================
   SHARED TICKER HOOK (Prevents Timer Deadlock / Thread Starvation)
   ============================================================ */

let globalTickSubscribers = new Set()
let globalTickerInterval = null

function startGlobalTicker() {
  if (!globalTickerInterval) {
    globalTickerInterval = setInterval(() => {
      const now = Date.now()
      globalTickSubscribers.forEach((callback) => callback(now))
    }, 1000)
  }
}

function stopGlobalTicker() {
  if (globalTickerInterval && globalTickSubscribers.size === 0) {
    clearInterval(globalTickerInterval)
    globalTickerInterval = null
  }
}

/**
 * Custom Hook: Subscribe to a single shared 1-second interval tick
 * @returns {number} current timestamp in ms
 */
export function useDeadlineTicker() {
  const [tick, setTick] = useState(() => Date.now())

  useEffect(() => {
    const handleTick = (now) => setTick(now)
    globalTickSubscribers.add(handleTick)
    startGlobalTicker()

    return () => {
      globalTickSubscribers.delete(handleTick)
      stopGlobalTicker()
    }
  }, [])

  return tick
}

/* ============================================================
   DEADLINE CATEGORIES & COLOR CONFIGURATIONS
   ============================================================ */

export const DEADLINE_CATEGORIES = {
  OVERDUE: 'overdue',
  DEADLINE_DAY: 'deadline-day',
  NEAR_DEADLINE: 'near-deadline',
  NORMAL: 'normal',
  COMPLETED: 'completed',
  UNTRACKED: 'untracked',
}

export const DEADLINE_COLOR_CONFIG = {
  [DEADLINE_CATEGORIES.OVERDUE]: {
    id: 'overdue',
    label: 'Overdue Work',
    badgeText: 'Overdue',
    bg: 'bg-red-100 dark:bg-red-950/50',
    text: 'text-red-700 dark:text-red-300',
    border: 'border-red-300 dark:border-red-800',
    cardBorder: 'border-l-4 border-l-red-500',
    dot: 'bg-red-500',
    hex: '#ef4444',
    iconColor: 'text-red-600 dark:text-red-400',
  },
  [DEADLINE_CATEGORIES.DEADLINE_DAY]: {
    id: 'deadline-day',
    label: 'Deadline Day Work',
    badgeText: 'Due Today',
    bg: 'bg-amber-100 dark:bg-amber-950/50',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-800',
    cardBorder: 'border-l-4 border-l-amber-500',
    dot: 'bg-amber-500',
    hex: '#f97316',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  [DEADLINE_CATEGORIES.NEAR_DEADLINE]: {
    id: 'near-deadline',
    label: 'Near Deadline Work',
    badgeText: 'Near Deadline',
    bg: 'bg-sky-100 dark:bg-sky-950/50',
    text: 'text-sky-800 dark:text-sky-300',
    border: 'border-sky-300 dark:border-sky-800',
    cardBorder: 'border-l-4 border-l-sky-500',
    dot: 'bg-sky-500',
    hex: '#3b82f6',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  [DEADLINE_CATEGORIES.NORMAL]: {
    id: 'normal',
    label: 'Normal Day Work',
    badgeText: 'Normal',
    bg: 'bg-emerald-100 dark:bg-emerald-950/50',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-800',
    cardBorder: 'border-l-4 border-l-emerald-500',
    dot: 'bg-emerald-500',
    hex: '#10b981',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  [DEADLINE_CATEGORIES.COMPLETED]: {
    id: 'completed',
    label: 'Completed Work',
    badgeText: 'Completed',
    bg: 'bg-gray-100 dark:bg-gray-800',
    text: 'text-gray-600 dark:text-gray-400',
    border: 'border-gray-200 dark:border-gray-700',
    cardBorder: 'border-l-4 border-l-gray-400',
    dot: 'bg-gray-400',
    hex: '#9ca3af',
    iconColor: 'text-gray-400',
  },
  [DEADLINE_CATEGORIES.UNTRACKED]: {
    id: 'untracked',
    label: 'Untracked Work',
    badgeText: 'No Deadline',
    bg: 'bg-gray-50 dark:bg-gray-800/40',
    text: 'text-gray-500 dark:text-gray-400',
    border: 'border-gray-200 dark:border-gray-700',
    cardBorder: '',
    dot: 'bg-gray-300',
    hex: '#6b7280',
    iconColor: 'text-gray-400',
  },
}

export function getDeadlineColorConfig(status) {
  return DEADLINE_COLOR_CONFIG[status] || DEADLINE_COLOR_CONFIG.untracked
}

/**
 * Determine the deadline status category of a task
 * @param {object} task - Task object
 * @param {array|object} columns - Columns array or map
 * @param {number} [nowTimestamp] - Optional current timestamp
 * @returns {string} Category ID
 */
export function getDeadlineStatus(task, columns = [], nowTimestamp = Date.now()) {
  if (!task) return DEADLINE_CATEGORIES.UNTRACKED

  // Check if column exists & has trackDeadline enabled
  let column = null
  if (Array.isArray(columns)) {
    column = columns.find((c) => c.id === task.columnId)
  } else if (columns && typeof columns === 'object') {
    column = columns[task.columnId]
  }

  // If column is completed (e.g. col-done or name contains Done/Completed), treat as completed
  if (task.columnId === 'col-done' || column?.name?.toLowerCase().includes('done')) {
    return DEADLINE_CATEGORIES.COMPLETED
  }

  // If story/column explicitly turns off deadline tracking, return UNTRACKED
  if (column && column.trackDeadline === false) {
    return DEADLINE_CATEGORIES.UNTRACKED
  }

  const dueDate = toDate(task.dueDate)
  if (!dueDate || isNaN(dueDate.getTime())) return DEADLINE_CATEGORIES.NORMAL

  const dueTime = dueDate.getTime()
  // Adjust time to end of day if date was set without specific time (e.g. 00:00:00)
  let targetTime = dueTime
  if (
    dueDate.getHours() === 0 &&
    dueDate.getMinutes() === 0 &&
    dueDate.getSeconds() === 0
  ) {
    targetTime = new Date(dueDate).setHours(23, 59, 59, 999)
  }

  const diff = targetTime - nowTimestamp

  if (diff < 0) {
    return DEADLINE_CATEGORIES.OVERDUE
  }

  // Due within 24 hours
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000
  if (diff <= TWENTY_FOUR_HOURS) {
    return DEADLINE_CATEGORIES.DEADLINE_DAY
  }

  // Due within 1 to 3 days (72 hours)
  const SEVENTY_TWO_HOURS = 72 * 60 * 60 * 1000
  if (diff <= SEVENTY_TWO_HOURS) {
    return DEADLINE_CATEGORIES.NEAR_DEADLINE
  }

  return DEADLINE_CATEGORIES.NORMAL
}

/**
 * Format remaining time down to seconds
 * @param {Date|Timestamp|string} dueDateInput
 * @param {number} [nowTimestamp]
 * @returns {object} { formattedText, isOverdue, days, hours, minutes, seconds }
 */
export function formatRemainingTime(dueDateInput, nowTimestamp = Date.now()) {
  const dueDate = toDate(dueDateInput)
  if (!dueDate || isNaN(dueDate.getTime())) return { formattedText: 'No deadline set', isOverdue: false }

  let targetTime = dueDate.getTime()
  if (
    dueDate.getHours() === 0 &&
    dueDate.getMinutes() === 0 &&
    dueDate.getSeconds() === 0
  ) {
    targetTime = new Date(dueDate).setHours(23, 59, 59, 999)
  }

  const diff = targetTime - nowTimestamp
  const isOverdue = diff < 0
  const absDiff = Math.abs(diff)

  const seconds = Math.floor((absDiff / 1000) % 60)
  const minutes = Math.floor((absDiff / (1000 * 60)) % 60)
  const hours = Math.floor((absDiff / (1000 * 60 * 60)) % 24)
  const days = Math.floor(absDiff / (1000 * 60 * 60 * 24))

  const pad = (n) => String(n).padStart(2, '0')

  let formattedText = ''
  if (days > 0) {
    formattedText = `${days}d ${hours}h ${minutes}m ${pad(seconds)}s`
  } else if (hours > 0) {
    formattedText = `${hours}h ${minutes}m ${pad(seconds)}s`
  } else {
    formattedText = `${minutes}m ${pad(seconds)}s`
  }

  if (isOverdue) {
    formattedText = `Overdue by ${formattedText}`
  } else {
    formattedText = `${formattedText} left`
  }

  return {
    formattedText,
    isOverdue,
    days,
    hours,
    minutes,
    seconds,
  }
}
