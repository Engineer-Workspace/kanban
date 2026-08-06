/**
 * Role-Based Access Control (RBAC) System
 *
 * Role Hierarchy (Level 5 = highest, Level 1 = lowest):
 *   5 - Administrator
 *   4 - Project Manager
 *   3 - Team Lead
 *   2 - Team Coordinator
 *   1 - Team Member
 *
 * Core Rules:
 * 1. Everyone can VIEW all tasks (shared board visibility)
 * 2. EDIT/DELETE permissions based on CREATOR's role (not assignee)
 * 3. Higher roles can manage lower roles' tasks (full access)
 * 4. Same-role peers can only manage their OWN tasks (except Admin = universal)
 * 5. Admin can manage everyone's tasks including other Admins
 * 6. Assignee can DRAG tasks (status update) but cannot edit/delete details
 * 7. Every role can create, edit, and delete their own tasks
 */

// Role definitions
export const ROLES = {
  ADMIN: 'admin',
  PROJECT_MANAGER: 'project_manager',
  TEAM_LEAD: 'team_lead',
  TEAM_COORDINATOR: 'team_coordinator',
  TEAM_MEMBER: 'team_member',
}

// Role hierarchy levels (higher = more permissions)
export const ROLE_LEVELS = {
  [ROLES.ADMIN]: 5,
  [ROLES.PROJECT_MANAGER]: 4,
  [ROLES.TEAM_LEAD]: 3,
  [ROLES.TEAM_COORDINATOR]: 2,
  [ROLES.TEAM_MEMBER]: 1,
}

// Role display names (mapped to user's naming convention)
export const ROLE_LABELS = {
  [ROLES.ADMIN]: 'Administrator',
  [ROLES.PROJECT_MANAGER]: 'Manager',
  [ROLES.TEAM_LEAD]: 'Lead',
  [ROLES.TEAM_COORDINATOR]: 'Coordinator',
  [ROLES.TEAM_MEMBER]: 'Researcher',
}

// Roles available for selection during signup (includes Admin, which requires passcode)
export const SIGNUP_ROLES = [
  ROLES.ADMIN,
  ROLES.PROJECT_MANAGER,
  ROLES.TEAM_LEAD,
  ROLES.TEAM_COORDINATOR,
  ROLES.TEAM_MEMBER,
]

// Role badge colors (Tailwind classes)
export const ROLE_COLORS = {
  [ROLES.ADMIN]: {
    bg: 'bg-purple-100',
    text: 'text-purple-700',
    border: 'border-purple-200',
    dot: 'bg-purple-500',
    darkBg: 'dark:bg-purple-900/30',
    darkText: 'dark:text-purple-300',
  },
  [ROLES.PROJECT_MANAGER]: {
    bg: 'bg-blue-100',
    text: 'text-blue-700',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
    darkBg: 'dark:bg-blue-900/30',
    darkText: 'dark:text-blue-300',
  },
  [ROLES.TEAM_LEAD]: {
    bg: 'bg-green-100',
    text: 'text-green-700',
    border: 'border-green-200',
    dot: 'bg-green-500',
    darkBg: 'dark:bg-green-900/30',
    darkText: 'dark:text-green-300',
  },
  [ROLES.TEAM_COORDINATOR]: {
    bg: 'bg-orange-100',
    text: 'text-orange-700',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
    darkBg: 'dark:bg-orange-900/30',
    darkText: 'dark:text-orange-300',
  },
  [ROLES.TEAM_MEMBER]: {
    bg: 'bg-gray-100',
    text: 'text-gray-700',
    border: 'border-gray-200',
    dot: 'bg-gray-500',
    darkBg: 'dark:bg-gray-700/30',
    darkText: 'dark:text-gray-300',
  },
}

// All roles in order (for dropdowns)
export const ALL_ROLES = [
  ROLES.ADMIN,
  ROLES.PROJECT_MANAGER,
  ROLES.TEAM_LEAD,
  ROLES.TEAM_COORDINATOR,
  ROLES.TEAM_MEMBER,
]

/**
 * Get the numeric level of a role
 * @param {string} role - The role key
 * @returns {number} Level (1-5), or 0 if invalid
 */
export function getRoleLevel(role) {
  return ROLE_LEVELS[role] || 0
}

/**
 * Check if a user can EDIT or DELETE a task
 * Based on the CREATOR's role vs the current user's role
 *
 * Rules:
 * - Admin can manage everyone (including other admins)
 * - Higher role can manage lower role's tasks
 * - Same role: can only manage OWN tasks (creator === currentUser)
 * - Lower role cannot manage higher role's tasks
 *
 * @param {object} currentUser - { uid, role }
 * @param {object} task - { createdById, createdByRole }
 * @returns {boolean}
 */
export function canManageTask(currentUser, task) {
  if (!currentUser || !task) return false
  if (!currentUser.role) return false

  // You can always manage your own tasks
  if (task.createdById === currentUser.uid) return true

  // Admin can manage everyone's tasks
  if (currentUser.role === ROLES.ADMIN) return true

  const userLevel = getRoleLevel(currentUser.role)
  const creatorLevel = getRoleLevel(task.createdByRole)

  // Cannot manage tasks created by someone at a higher or equal level
  // (unless it's your own task, already checked above)
  if (creatorLevel >= userLevel) return false

  // User level is strictly higher than creator level → can manage
  return true
}

/**
 * Check if a user can DRAG (move) a task between columns
 * Assignee can drag for status updates, even if they can't edit details
 *
 * @param {object} currentUser - { uid, role }
 * @param {object} task - { createdById, createdByRole, assignedToId }
 * @returns {boolean}
 */
export function canDragTask(currentUser, task) {
  if (!currentUser || !task) return false
  if (!currentUser.role) return false

  // If you can manage the task, you can drag it
  if (canManageTask(currentUser, task)) return true

  // The assignee can drag the task (status update only)
  if (task.assignedToId === currentUser.uid) return true

  return false
}

/**
 * Check if a user can EDIT task details (not just drag)
 * This is the same as canManageTask — only creator or higher roles
 *
 * @param {object} currentUser - { uid, role }
 * @param {object} task - { createdById, createdByRole }
 * @returns {boolean}
 */
export function canEditTask(currentUser, task) {
  return canManageTask(currentUser, task)
}

/**
 * Check if a user can DELETE a task
 * Same as canManageTask
 *
 * @param {object} currentUser - { uid, role }
 * @param {object} task - { createdById, createdByRole }
 * @returns {boolean}
 */
export function canDeleteTask(currentUser, task) {
  return canManageTask(currentUser, task)
}

/**
 * Check if a user can CREATE a task and assign it to a specific user
 *
 * Rules:
 * - Admin can assign to anyone
 * - PM can assign to self, TL, TC, TM
 * - TL can assign to self, TC, TM
 * - TC can assign to self, TM
 * - TM can assign to self only
 *
 * @param {string} currentUserRole - The current user's role
 * @param {string} targetUserRole - The role of the user being assigned
 * @returns {boolean}
 */
export function canAssignTo(currentUserRole, targetUserRole) {
  if (!currentUserRole || !targetUserRole) return false

  // Admin can assign to anyone
  if (currentUserRole === ROLES.ADMIN) return true

  const userLevel = getRoleLevel(currentUserRole)
  const targetLevel = getRoleLevel(targetUserRole)

  // Can assign to self or anyone at a lower level
  return targetLevel <= userLevel
}

/**
 * Get the list of users that the current user can assign tasks to
 * (based on role hierarchy)
 *
 * @param {string} currentUserRole - The current user's role
 * @param {array} allUsers - Array of user objects { uid, role, displayName, email }
 * @returns {array} Filtered list of users that can be assigned
 */
export function getAssignableUsers(currentUserRole, allUsers) {
  if (!currentUserRole || !allUsers) return []

  return allUsers.filter((user) => canAssignTo(currentUserRole, user.role))
}

/**
 * Check if a user can manage (change role, approve, reject) another user
 * Only Admin can manage users
 *
 * @param {string} currentUserRole
 * @returns {boolean}
 */
export function canManageUsers(currentUserRole) {
  return currentUserRole === ROLES.ADMIN
}

/**
 * Check if a user can create boards
 * All active users can create boards
 *
 * @param {string} currentUserRole
 * @returns {boolean}
 */
export function canCreateBoard(currentUserRole) {
  return !!currentUserRole
}

/**
 * Check if a user can delete a board
 * Only the board creator or Admin can delete
 *
 * @param {object} currentUser - { uid, role }
 * @param {object} board - { createdById }
 * @returns {boolean}
 */
export function canDeleteBoard(currentUser, board) {
  if (!currentUser || !board) return false
  if (currentUser.role === ROLES.ADMIN) return true
  return board.createdById === currentUser.uid
}

/**
 * Check if a user can edit a board
 * Only the board creator or Admin can edit
 *
 * @param {object} currentUser - { uid, role }
 * @param {object} board - { createdById }
 * @returns {boolean}
 */
export function canEditBoard(currentUser, board) {
  if (!currentUser || !board) return false
  if (currentUser.role === ROLES.ADMIN) return true
  return board.createdById === currentUser.uid
}

/**
 * Get a description of what a role can do (for UI tooltips/help)
 * @param {string} role
 * @returns {string}
 */
export function getRoleDescription(role) {
  const descriptions = {
    [ROLES.ADMIN]:
      'Full access. Can view, add, edit, and delete anyone\'s tasks. Can manage users and boards.',
    [ROLES.PROJECT_MANAGER]:
      'Can manage tasks created by Team Leads, Coordinators, and Members. Can create and manage own tasks.',
    [ROLES.TEAM_LEAD]:
      'Can manage tasks created by Team Coordinators and Members. Can create and manage own tasks.',
    [ROLES.TEAM_COORDINATOR]:
      'Can manage tasks created by Team Members. Can create and manage own tasks.',
    [ROLES.TEAM_MEMBER]:
      'Can create and manage own tasks. Can drag assigned tasks to update status.',
  }
  return descriptions[role] || ''
}