/**
 * PendingApproval - Screen for users awaiting admin approval
 */

import { Clock, XCircle, LogOut, Kanban } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Button from '../ui/Button'

export default function PendingApproval() {
  const { user, logout } = useAuth()

  const isRejected = user?.status === 'rejected'

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 px-4">
      <div className="w-full max-w-md text-center">
        {/* Logo */}
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 text-white mb-6">
          <Kanban size={32} />
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
          {isRejected ? (
            <>
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 mb-4">
                <XCircle size={32} className="text-red-600 dark:text-red-400" />
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Account Rejected
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Unfortunately, your account registration has been rejected by the
                administrator. Please contact your administrator for more information.
              </p>
            </>
          ) : (
            <>
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 mb-4">
                <Clock size={32} className="text-amber-600 dark:text-amber-400" />
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Awaiting Approval
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Hi <span className="font-medium">{user?.displayName || user?.email}</span>,
                your account has been created successfully and is now pending administrator
                approval. You'll be able to access the application once an administrator
                approves your account and assigns you a role.
              </p>

              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 mb-6 text-left">
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mb-1">
                  What happens next?
                </p>
                <ul className="text-xs text-gray-600 dark:text-gray-400 space-y-1 list-disc list-inside">
                  <li>An admin will review your registration</li>
                  <li>You'll be assigned a role (Member, Coordinator, Lead, etc.)</li>
                  <li>Once approved, you can access the Kanban board</li>
                </ul>
              </div>
            </>
          )}

          <Button variant="outline" onClick={logout} className="w-full">
            <LogOut size={18} />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  )
}