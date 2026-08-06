/**
 * BackupRestorePanel - Admin panel for backup scheduling, JSON data export, and restoration
 */

import { useState, useEffect } from 'react'
import {
  Download,
  Upload,
  Calendar,
  Clock,
  ShieldCheck,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  RefreshCw,
  Users,
  Kanban,
  ListTodo,
} from 'lucide-react'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import {
  exportFullDatabaseBackup,
  importFullDatabaseRestore,
  reinitializeDatabase,
  saveBackupScheduleConfig,
  subscribeToBackupConfig,
  toDate,
} from '../../lib/firestore'

const SCHEDULE_OPTIONS = [
  { value: 'everyday', label: 'Every day (Daily)' },
  { value: 'every_3_days', label: 'Every 3 days' },
  { value: 'weekly', label: 'In a week (Weekly)' },
  { value: 'monthly', label: 'In a month (Monthly)' },
  { value: 'manual', label: 'Manual only (On-demand)' },
]

export default function BackupRestorePanel({ currentUser }) {
  const [_scheduleConfig, setScheduleConfig] = useState(null)
  const [frequency, setFrequency] = useState('everyday')
  const [savingConfig, setSavingConfig] = useState(false)

  // Export state
  const [exporting, setExporting] = useState(false)
  const [lastExported, setLastExported] = useState(null)

  // Import / Restore state
  const [selectedFile, setSelectedFile] = useState(null)
  const [parsedBackup, setParsedBackup] = useState(null)
  const [fileError, setFileError] = useState('')
  const [showRestoreModal, setShowRestoreModal] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreSuccess, setRestoreSuccess] = useState('')

  // Reinitialize state
  const [showReinitModal, setShowReinitModal] = useState(false)
  const [reinitializing, setReinitializing] = useState(false)
  const [reinitSuccess, setReinitSuccess] = useState('')

  // Subscribe to backup config
  useEffect(() => {
    const unsub = subscribeToBackupConfig((data) => {
      if (data) {
        setScheduleConfig(data)
        if (data.frequency) setFrequency(data.frequency)
        if (data.lastBackupAt) setLastExported(toDate(data.lastBackupAt))
      }
    })
    return unsub
  }, [])

  const handleFrequencyChange = async (newFreq) => {
    setFrequency(newFreq)
    setSavingConfig(true)
    try {
      await saveBackupScheduleConfig({
        frequency: newFreq,
        updatedBy: currentUser?.uid || null,
      })
    } catch (err) {
      console.error('Error saving schedule config:', err)
    } finally {
      setSavingConfig(false)
    }
  }

  // Trigger JSON download
  const handleTakeBackup = async () => {
    setExporting(true)
    try {
      const backupData = await exportFullDatabaseBackup()
      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
        JSON.stringify(backupData, null, 2)
      )}`

      const now = new Date()
      const dateStr = now.toISOString().split('T')[0]
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '')
      const fileName = `kanbanflow_backup_${dateStr}_${timeStr}.json`

      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute('href', jsonString)
      downloadAnchor.setAttribute('download', fileName)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()

      setLastExported(now)
      await saveBackupScheduleConfig({
        frequency,
        lastBackupAt: now.toISOString(),
        updatedBy: currentUser?.uid || null,
      })
    } catch (err) {
      console.error('Error generating backup:', err)
      alert('Failed to generate backup snapshot.')
    } finally {
      setExporting(false)
    }
  }

  // Handle file select for restore
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    setFileError('')
    setRestoreSuccess('')
    if (!file) return

    if (!file.name.endsWith('.json')) {
      setFileError('Please select a valid JSON backup file.')
      setSelectedFile(null)
      setParsedBackup(null)
      return
    }

    setSelectedFile(file)
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result)
        if (!json.data || (!json.data.users && !json.data.boards && !json.data.tasks)) {
          throw new Error('Invalid backup schema')
        }
        setParsedBackup(json)
      } catch (err) {
        setFileError('Failed to parse JSON file. Ensure it is a valid KanbanFlow backup snapshot.')
        setParsedBackup(null)
      }
    }
    reader.readAsText(file)
  }

  // Execute restore
  const handleExecuteRestore = async () => {
    if (!parsedBackup) return
    setRestoring(true)
    setRestoreSuccess('')
    try {
      await importFullDatabaseRestore(parsedBackup)
      setRestoreSuccess('Database successfully restored! All users, boards, and tasks have been imported.')
      setShowRestoreModal(false)
      setSelectedFile(null)
      setParsedBackup(null)
    } catch (err) {
      console.error('Error restoring database:', err)
      alert('Failed to restore database from backup file.')
    } finally {
      setRestoring(false)
    }
  }

  // Execute database reinitialization
  const handleExecuteReinit = async () => {
    setReinitializing(true)
    setReinitSuccess('')
    try {
      await reinitializeDatabase(currentUser?.uid)
      setReinitSuccess('Database has been successfully reinitialized! All boards, tasks, and non-admin users have been cleared.')
      setShowReinitModal(false)
    } catch (err) {
      console.error('Error reinitializing database:', err)
      alert('Failed to reinitialize database: ' + err.message)
    } finally {
      setReinitializing(false)
    }
  }

  // Calculate schedule status badge
  const isBackupDue = () => {
    if (!lastExported || frequency === 'manual') return false
    const now = new Date()
    const diffDays = (now.getTime() - lastExported.getTime()) / (1000 * 3600 * 24)
    if (frequency === 'everyday' && diffDays >= 1) return true
    if (frequency === 'every_3_days' && diffDays >= 3) return true
    if (frequency === 'weekly' && diffDays >= 7) return true
    if (frequency === 'monthly' && diffDays >= 30) return true
    return false
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Schedule Configuration Card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Calendar size={20} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Backup Schedule Settings
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Configure automated backup frequency
                  </p>
                </div>
              </div>
              {isBackupDue() ? (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 flex items-center gap-1">
                  <AlertTriangle size={12} />
                  Backup Due
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300 flex items-center gap-1">
                  <CheckCircle2 size={12} />
                  Active
                </span>
              )}
            </div>

            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-2">
              Automated Frequency
            </label>
            <div className="relative">
              <select
                value={frequency}
                onChange={(e) => handleFrequencyChange(e.target.value)}
                disabled={savingConfig}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-700/60 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              >
                {SCHEDULE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <Clock size={14} />
              <span>
                Last Backup:{' '}
                <strong className="text-gray-700 dark:text-gray-200">
                  {lastExported ? lastExported.toLocaleString() : 'Never'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Take Backup Card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-700 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                <Database size={20} className="text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Export Data Snapshot
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Download complete database backup in JSON format
                </p>
              </div>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
              Exporting generates a structured snapshot containing all registered users, Kanban boards, columns, and task cards. Store it in a secure location.
            </p>
          </div>

          <Button
            onClick={handleTakeBackup}
            loading={exporting}
            className="w-full py-3 rounded-xl shadow-md shadow-blue-500/20"
          >
            <Download size={18} />
            Take Backup Now (.json)
          </Button>
        </div>
      </div>

      {/* Restore Database Card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-700 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
            <Upload size={20} className="text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Restore Database Snapshot
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Upload a previously downloaded JSON backup file to restore application state
            </p>
          </div>
        </div>

        {restoreSuccess && (
          <div className="mb-6 flex items-center gap-2.5 p-4 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900/50 text-green-700 dark:text-green-300 text-sm font-medium">
            <CheckCircle2 size={20} className="flex-shrink-0" />
            <span>{restoreSuccess}</span>
          </div>
        )}

        {fileError && (
          <div className="mb-6 flex items-center gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-sm font-medium">
            <AlertTriangle size={20} className="flex-shrink-0" />
            <span>{fileError}</span>
          </div>
        )}

        {/* File Upload Zone */}
        <div className="border-2 border-dashed border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-6 text-center transition-colors bg-gray-50/50 dark:bg-gray-900/30">
          <input
            type="file"
            accept=".json"
            id="backup-file-input"
            onChange={handleFileSelect}
            className="hidden"
          />
          <label htmlFor="backup-file-input" className="cursor-pointer block">
            <FileJson size={36} className="mx-auto text-blue-500 mb-3" />
            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
              {selectedFile ? selectedFile.name : 'Click to upload or drag JSON backup file here'}
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Only valid KanbanFlow snapshot files (.json) supported
            </p>
          </label>
        </div>

        {/* Snapshot Summary Preview */}
        {parsedBackup && (
          <div className="mt-6 p-5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50">
            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
              <ShieldCheck size={16} className="text-blue-600" />
              Backup File Inspection Preview
            </h4>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-blue-100 dark:border-gray-700">
                <Users size={18} className="mx-auto text-blue-500 mb-1" />
                <p className="text-lg font-bold text-gray-900 dark:text-white">
                  {parsedBackup.counts?.users ?? parsedBackup.data?.users?.length ?? 0}
                </p>
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Users</p>
              </div>

              <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-blue-100 dark:border-gray-700">
                <Kanban size={18} className="mx-auto text-indigo-500 mb-1" />
                <p className="text-lg font-bold text-gray-900 dark:text-white">
                  {parsedBackup.counts?.boards ?? parsedBackup.data?.boards?.length ?? 0}
                </p>
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Boards</p>
              </div>

              <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-blue-100 dark:border-gray-700">
                <ListTodo size={18} className="mx-auto text-green-500 mb-1" />
                <p className="text-lg font-bold text-gray-900 dark:text-white">
                  {parsedBackup.counts?.tasks ?? parsedBackup.data?.tasks?.length ?? 0}
                </p>
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">Tasks</p>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <Button
                variant="primary"
                onClick={() => setShowRestoreModal(true)}
                className="py-2.5 px-5 text-sm font-semibold"
              >
                <RefreshCw size={16} />
                Restore Database State
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Reinitialize Database Card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 sm:p-8 border border-red-200 dark:border-red-900/50 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center">
            <AlertTriangle size={20} className="text-red-600 dark:text-red-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Reinitialize Database (Factory Reset)
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Clear all boards, tasks, and non-admin users to reset the database to an initial clean state
            </p>
          </div>
        </div>

        {reinitSuccess && (
          <div className="mb-6 flex items-center gap-2.5 p-4 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900/50 text-green-700 dark:text-green-300 text-sm font-medium">
            <CheckCircle2 size={20} className="flex-shrink-0" />
            <span>{reinitSuccess}</span>
          </div>
        )}

        <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
          <strong>Warning:</strong> Reinitializing the database will permanently delete all created boards, column cards, tasks, and registered user profiles (except your active Administrator account). This action cannot be undone unless you have taken a JSON backup snapshot.
        </p>

        <div className="flex justify-end">
          <Button
            variant="danger"
            onClick={() => setShowReinitModal(true)}
            className="py-2.5 px-5 text-sm font-semibold"
          >
            <RefreshCw size={16} />
            Reinitialize Database Now
          </Button>
        </div>
      </div>

      {/* Restore Confirmation Modal */}
      <ConfirmDialog
        isOpen={showRestoreModal}
        onClose={() => setShowRestoreModal(false)}
        onConfirm={handleExecuteRestore}
        title="Restore Database Snapshot"
        message="Are you sure you want to restore the database from this backup file? This will overwrite or update existing users, boards, and tasks with the snapshot data."
        confirmText="Yes, Restore Now"
        loading={restoring}
      />

      {/* Reinitialize Confirmation Modal */}
      <ConfirmDialog
        isOpen={showReinitModal}
        onClose={() => setShowReinitModal(false)}
        onConfirm={handleExecuteReinit}
        title="Reinitialize Database"
        message="DANGER: Are you sure you want to REINITIALIZE the entire database? All boards, tasks, and user profiles will be permanently cleared from Firestore. Your admin account will remain active."
        confirmText="Yes, Reinitialize Database"
        loading={reinitializing}
      />
    </div>
  )
}
