/**
 * Firestore Service Layer
 * All database operations for users, boards, and tasks
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore'
import { db, deleteUserAuthCallable, reinitializeAuthCallable } from './firebase'
import { ROLES } from './rbac'

/* ============================================================
   USERS
   ============================================================ */

/**
 * Create a user document in Firestore after signup
 * @param {string} uid - Firebase Auth UID
 * @param {object} data - { email, displayName, role, status }
 */
export async function createUserDocument(uid, data) {
  const userRef = doc(db, 'users', uid)
  await setDoc(userRef, {
    email: data.email,
    displayName: data.displayName,
    role: data.role || null,
    requestedRole: data.requestedRole || null,
    status: data.status || 'pending',
    createdAt: serverTimestamp(),
    approvedBy: null,
  })
}

/**
 * Get a single user document
 * @param {string} uid
 * @returns {Promise<object|null>}
 */
export async function getUserDocument(uid) {
  const userRef = doc(db, 'users', uid)
  const snap = await getDoc(userRef)
  if (snap.exists()) {
    return { uid: snap.id, ...snap.data() }
  }
  return null
}

/**
 * Subscribe to current user's document in real-time
 * @param {string} uid
 * @param {function} callback - receives user object
 * @param {function} errorCallback - receives error
 * @returns {function} unsubscribe
 */
export function subscribeToUserDocument(uid, callback, errorCallback) {
  const userRef = doc(db, 'users', uid)
  return onSnapshot(
    userRef,
    (snap) => {
      if (snap.exists()) {
        callback({ uid: snap.id, ...snap.data() })
      } else {
        callback(null)
      }
    },
    (error) => {
      if (errorCallback) {
        errorCallback(error)
      } else {
        console.error('subscribeToUserDocument error:', error)
      }
    }
  )
}

/**
 * Get all users (Admin only)
 * @returns {Promise<array>}
 */
export async function getAllUsers() {
  const usersRef = collection(db, 'users')
  const snap = await getDocs(usersRef)
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }))
}

/**
 * Subscribe to all users in real-time (Admin panel)
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribeToAllUsers(callback) {
  const usersRef = collection(db, 'users')
  return onSnapshot(usersRef, (snap) => {
    const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }))
    callback(users)
  })
}

/**
 * Update a user's role and status (Admin only)
 * @param {string} uid
 * @param {object} data - { role?, status?, approvedBy? }
 */
export async function updateUserDocument(uid, data) {
  const userRef = doc(db, 'users', uid)
  await updateDoc(userRef, {
    ...data,
    updatedAt: serverTimestamp(),
  })
}

/**
 * Approve a user and assign a role
 * @param {string} uid
 * @param {string} role
 * @param {string} approvedByUid
 */
export async function approveUser(uid, role, approvedByUid) {
  await updateUserDocument(uid, {
    role,
    status: 'active',
    approvedBy: approvedByUid,
  })
}

/**
 * Reject a user
 * @param {string} uid
 */
export async function rejectUser(uid) {
  await updateUserDocument(uid, {
    status: 'rejected',
  })
}

/* ============================================================
   BOARDS
   ============================================================ */

/**
 * Create a new board
 * @param {object} data - { name, description, createdById, createdByEmail, memberIds }
 * @returns {Promise<string>} board ID
 */
export async function createBoard(data) {
  const boardsRef = collection(db, 'boards')
  const docRef = await addDoc(boardsRef, {
    name: data.name,
    description: data.description || '',
    createdById: data.createdById,
    createdByEmail: data.createdByEmail,
    createdByRole: data.createdByRole,
    memberIds: data.memberIds || [],
    columns: [
      { id: 'col-todo', name: 'To Do', order: 0 },
      { id: 'col-inprogress', name: 'In Progress', order: 1 },
      { id: 'col-review', name: 'Review', order: 2 },
      { id: 'col-done', name: 'Done', order: 3 },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return docRef.id
}

/**
 * Get all boards (that the user is a member of or created)
 * @param {string} uid
 * @returns {Promise<array>}
 */
export async function getBoardsForUser(uid) {
  const boardsRef = collection(db, 'boards')
  const q = query(boardsRef, where('memberIds', 'array-contains', uid))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

/**
 * Subscribe to boards for a user in real-time
 * @param {string} uid
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribeToBoards(uid, callback) {
  const boardsRef = collection(db, 'boards')
  const q = query(boardsRef, where('memberIds', 'array-contains', uid))
  return onSnapshot(q, (snap) => {
    const boards = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    // Sort by createdAt client-side (serverTimestamp may be null initially)
    boards.sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || 0
      const bTime = b.createdAt?.toMillis?.() || 0
      return aTime - bTime
    })
    callback(boards)
  })
}

/**
 * Get a single board by ID
 * @param {string} boardId
 * @returns {Promise<object|null>}
 */
export async function getBoard(boardId) {
  const boardRef = doc(db, 'boards', boardId)
  const snap = await getDoc(boardRef)
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() }
  }
  return null
}

/**
 * Subscribe to a single board in real-time
 * @param {string} boardId
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribeToBoard(boardId, callback) {
  const boardRef = doc(db, 'boards', boardId)
  return onSnapshot(boardRef, (snap) => {
    if (snap.exists()) {
      callback({ id: snap.id, ...snap.data() })
    } else {
      callback(null)
    }
  })
}

/**
 * Update a board
 * @param {string} boardId
 * @param {object} data
 */
export async function updateBoard(boardId, data) {
  const boardRef = doc(db, 'boards', boardId)
  await updateDoc(boardRef, {
    ...data,
    updatedAt: serverTimestamp(),
  })
}

/**
 * Update board columns
 * @param {string} boardId
 * @param {array} columns
 */
export async function updateBoardColumns(boardId, columns) {
  await updateBoard(boardId, { columns })
}

/**
 * Delete a board and all its tasks
 * @param {string} boardId
 */
export async function deleteBoard(boardId) {
  // Delete all tasks in the board first
  const tasksRef = collection(db, 'tasks')
  const q = query(tasksRef, where('boardId', '==', boardId))
  const snap = await getDocs(q)
  const deletePromises = snap.docs.map((d) => deleteDoc(d.ref))
  await Promise.all(deletePromises)

  // Delete the board
  const boardRef = doc(db, 'boards', boardId)
  await deleteDoc(boardRef)
}

/* ============================================================
   TASKS
   ============================================================ */

/**
 * Create a new task
 * Also adds the assignee to the board's memberIds so they can see the board
 * @param {object} data - Task fields
 * @returns {Promise<string>} task ID
 */
export async function createTask(data) {
  const tasksRef = collection(db, 'tasks')
  const docRef = await addDoc(tasksRef, {
    title: data.title,
    description: data.description || '',
    boardId: data.boardId,
    columnId: data.columnId,
    order: data.order || 0,
    createdById: data.createdById,
    createdByEmail: data.createdByEmail,
    createdByRole: data.createdByRole,
    createdByName: data.createdByName,
    assignedToId: data.assignedToId || null,
    assignedToName: data.assignedToName || null,
    assignedToRole: data.assignedToRole || null,
    dueDate: data.dueDate || null,
    labels: data.labels || [],
    subtasks: data.subtasks || [],
    priority: data.priority || 'medium',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  // Add the assignee to the board's memberIds so they can see the board
  if (data.assignedToId && data.assignedToId !== data.createdById) {
    const boardRef = doc(db, 'boards', data.boardId)
    const boardSnap = await getDoc(boardRef)
    if (boardSnap.exists()) {
      const boardData = boardSnap.data()
      const memberIds = boardData.memberIds || []
      if (!memberIds.includes(data.assignedToId)) {
        await updateDoc(boardRef, {
          memberIds: [...memberIds, data.assignedToId],
          updatedAt: serverTimestamp(),
        })
      }
    }
  }

  return docRef.id
}

/**
 * Subscribe to all tasks for a board in real-time
 * @param {string} boardId
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribeToTasks(boardId, callback) {
  const tasksRef = collection(db, 'tasks')
  const q = query(tasksRef, where('boardId', '==', boardId))
  return onSnapshot(q, (snap) => {
    const tasks = snap.docs.map((d) => {
      const data = d.data()
      return { id: d.id, ...data }
    })
    // Sort by order within each column
    tasks.sort((a, b) => (a.order || 0) - (b.order || 0))
    callback(tasks)
  })
}

/**
 * Subscribe to all tasks assigned to a specific user (across all boards)
 * This is a direct query by assignedToId — does not depend on board membership
 * @param {string} uid - User ID
 * @param {function} callback
 * @returns {function} unsubscribe
 */
export function subscribeToMyTasks(uid, callback) {
  const tasksRef = collection(db, 'tasks')
  const q = query(tasksRef, where('assignedToId', '==', uid))
  return onSnapshot(q, (snap) => {
    const tasks = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    callback(tasks)
  })
}

/**
 * Update a task
 * Also adds the new assignee to the board's memberIds if changed
 * @param {string} taskId
 * @param {object} data
 */
export async function updateTask(taskId, data) {
  const taskRef = doc(db, 'tasks', taskId)
  await updateDoc(taskRef, {
    ...data,
    updatedAt: serverTimestamp(),
  })

  // If assignee changed, add the new assignee to the board's memberIds
  if (data.assignedToId) {
    const taskSnap = await getDoc(taskRef)
    if (taskSnap.exists()) {
      const taskData = taskSnap.data()
      if (taskData.boardId) {
        const boardRef = doc(db, 'boards', taskData.boardId)
        const boardSnap = await getDoc(boardRef)
        if (boardSnap.exists()) {
          const boardData = boardSnap.data()
          const memberIds = boardData.memberIds || []
          if (!memberIds.includes(data.assignedToId)) {
            await updateDoc(boardRef, {
              memberIds: [...memberIds, data.assignedToId],
              updatedAt: serverTimestamp(),
            })
          }
        }
      }
    }
  }
}

/**
 * Move a task to a different column and/or change order
 * @param {string} taskId
 * @param {string} columnId
 * @param {number} order
 */
export async function moveTask(taskId, columnId, order) {
  await updateTask(taskId, { columnId, order })
}

/**
 * Update subtask completion
 * @param {string} taskId
 * @param {array} subtasks
 */
export async function updateSubtasks(taskId, subtasks) {
  await updateTask(taskId, { subtasks })
}

/**
 * Delete a task
 * @param {string} taskId
 */
export async function deleteTask(taskId) {
  const taskRef = doc(db, 'tasks', taskId)
  await deleteDoc(taskRef)
}

/**
 * Reorder tasks within a column after drag & drop
 * @param {array} tasks - Array of { id, order } to update
 */
export async function reorderTasks(tasks) {
  const promises = tasks.map((t) => {
    const taskRef = doc(db, 'tasks', t.id)
    return updateDoc(taskRef, { order: t.order, columnId: t.columnId, updatedAt: serverTimestamp() })
  })
  await Promise.all(promises)
}

/**
 * Delete a user document (Admin only)
 * Prevents deleting admin accounts and cleans up user references in boards and tasks.
 * @param {string} uid - Target user ID
 */
export async function deleteUserDocument(uid) {
  const userRef = doc(db, 'users', uid)
  const snap = await getDoc(userRef)
  
  if (snap.exists()) {
    const userData = snap.data()
    if (userData.role === ROLES.ADMIN) {
      throw new Error('Administrator accounts cannot be deleted.')
    }
  }

  // 1. Attempt to delete user account from Firebase Auth via Cloud Function
  try {
    await deleteUserAuthCallable({ targetUid: uid })
  } catch (authErr) {
    console.warn('Firebase Auth user deletion notice:', authErr)
  }

  // 2. Delete user document from Firestore users collection
  await deleteDoc(userRef)

  // 2. Clean up user from boards memberIds
  try {
    const boardsRef = collection(db, 'boards')
    const boardsSnap = await getDocs(query(boardsRef, where('memberIds', 'array-contains', uid)))
    for (const bDoc of boardsSnap.docs) {
      const bData = bDoc.data()
      const updatedMembers = (bData.memberIds || []).filter((id) => id !== uid)
      await updateDoc(bDoc.ref, { memberIds: updatedMembers, updatedAt: serverTimestamp() })
    }
  } catch (err) {
    console.error('Error cleaning up user from boards:', err)
  }

  // 3. Clean up user assigned tasks
  try {
    const tasksRef = collection(db, 'tasks')
    const tasksSnap = await getDocs(query(tasksRef, where('assignedToId', '==', uid)))
    for (const tDoc of tasksSnap.docs) {
      await updateDoc(tDoc.ref, {
        assignedToId: null,
        assignedToName: null,
        assignedToRole: null,
        updatedAt: serverTimestamp(),
      })
    }
  } catch (err) {
    console.error('Error cleaning up user from tasks:', err)
  }
}

/**
 * Reinitialize / Factory Reset the database
 * Clears all boards, tasks, and non-admin users from BOTH Firebase Auth and Firestore database
 * @param {string} currentAdminUid - UID of current performing admin
 */
export async function reinitializeDatabase(currentAdminUid) {
  // 1. Delete non-admin users from Firebase Auth via Cloud Function
  try {
    await reinitializeAuthCallable()
  } catch (authErr) {
    console.warn('Firebase Auth bulk deletion notice:', authErr)
  }

  // 2. Delete non-admin users from Firestore (and call deleteUserDocument for each)
  const usersSnap = await getDocs(collection(db, 'users'))
  const userDeletions = usersSnap.docs
    .filter((d) => d.id !== currentAdminUid)
    .map((d) => deleteUserDocument(d.id).catch(() => deleteDoc(d.ref)))
  await Promise.all(userDeletions)

  // 3. Delete all tasks
  const tasksSnap = await getDocs(collection(db, 'tasks'))
  await Promise.all(tasksSnap.docs.map((d) => deleteDoc(d.ref)))

  // 4. Delete all boards
  const boardsSnap = await getDocs(collection(db, 'boards'))
  await Promise.all(boardsSnap.docs.map((d) => deleteDoc(d.ref)))

  // 5. Clear backup settings
  const configRef = doc(db, 'settings', 'backup_config')
  await deleteDoc(configRef).catch(() => {})
}

/* ============================================================
   BACKUP & RESTORE
   ============================================================ */

/**
 * Export a complete JSON snapshot of all database collections (users, boards, tasks)
 * @returns {Promise<object>} Backup data object
 */
export async function exportFullDatabaseBackup() {
  // Fetch all users
  const usersRef = collection(db, 'users')
  const usersSnap = await getDocs(usersRef)
  const users = usersSnap.docs.map((d) => {
    const data = d.data()
    return {
      uid: d.id,
      ...data,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || null,
      updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || null,
    }
  })

  // Fetch all boards
  const boardsRef = collection(db, 'boards')
  const boardsSnap = await getDocs(boardsRef)
  const boards = boardsSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      ...data,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || null,
      updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || null,
    }
  })

  // Fetch all tasks
  const tasksRef = collection(db, 'tasks')
  const tasksSnap = await getDocs(tasksRef)
  const tasks = tasksSnap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      ...data,
      dueDate: data.dueDate?.toDate?.()?.toISOString() || data.dueDate || null,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || null,
      updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || null,
    }
  })

  const backupObj = {
    appName: 'KanbanFlow',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    counts: {
      users: users.length,
      boards: boards.length,
      tasks: tasks.length,
    },
    data: {
      users,
      boards,
      tasks,
    },
  }

  return backupObj
}

/**
 * Restore database from a backup JSON object
 * @param {object} backupObj
 */
export async function importFullDatabaseRestore(backupObj) {
  if (!backupObj || !backupObj.data) {
    throw new Error('Invalid backup file format')
  }

  const { users = [], boards = [], tasks = [] } = backupObj.data

  // Restore Users
  for (const user of users) {
    const { uid, ...userData } = user
    if (!uid) continue
    const userRef = doc(db, 'users', uid)
    await setDoc(userRef, {
      ...userData,
      createdAt: userData.createdAt ? toTimestamp(userData.createdAt) : serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }

  // Restore Boards
  for (const board of boards) {
    const { id, ...boardData } = board
    if (!id) continue
    const boardRef = doc(db, 'boards', id)
    await setDoc(boardRef, {
      ...boardData,
      createdAt: boardData.createdAt ? toTimestamp(boardData.createdAt) : serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }

  // Restore Tasks
  for (const task of tasks) {
    const { id, ...taskData } = task
    if (!id) continue
    const taskRef = doc(db, 'tasks', id)
    await setDoc(taskRef, {
      ...taskData,
      dueDate: taskData.dueDate ? toTimestamp(taskData.dueDate) : null,
      createdAt: taskData.createdAt ? toTimestamp(taskData.createdAt) : serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }
}

/**
 * Save backup schedule settings
 * @param {object} config - { frequency, lastBackupAt, updatedBy }
 */
export async function saveBackupScheduleConfig(config) {
  const configRef = doc(db, 'settings', 'backup_config')
  await setDoc(
    configRef,
    {
      ...config,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
}

/**
 * Subscribe to backup schedule settings
 * @param {function} callback
 */
export function subscribeToBackupConfig(callback) {
  const configRef = doc(db, 'settings', 'backup_config')
  return onSnapshot(configRef, (snap) => {
    if (snap.exists()) {
      callback({ id: snap.id, ...snap.data() })
    } else {
      callback(null)
    }
  })
}

/* ============================================================
   UTILITY
   ============================================================ */

/**
 * Convert a Firestore Timestamp to a JS Date
 * @param {Timestamp|Date|null} timestamp
 * @returns {Date|null}
 */
export function toDate(timestamp) {
  if (!timestamp) return null
  if (timestamp instanceof Date) return isNaN(timestamp.getTime()) ? null : timestamp
  if (typeof timestamp?.toDate === 'function') {
    try {
      const d = timestamp.toDate()
      return isNaN(d?.getTime?.()) ? null : d
    } catch {
      // fallback if toDate fails on pending snapshot
    }
  }
  if (typeof timestamp === 'object' && timestamp?.seconds !== undefined) {
    const d = new Date(timestamp.seconds * 1000)
    return isNaN(d.getTime()) ? null : d
  }
  if (typeof timestamp === 'number') {
    const d = new Date(timestamp)
    return isNaN(d.getTime()) ? null : d
  }
  if (typeof timestamp === 'string') {
    const d = new Date(timestamp)
    return isNaN(d.getTime()) ? null : d
  }
  return null
}

/**
 * Convert a Date to a Firestore Timestamp
 * @param {Date|string|null} date
 * @returns {Timestamp|null}
 */
export function toTimestamp(date) {
  if (!date) return null
  if (date instanceof Date) return Timestamp.fromDate(date)
  if (typeof date === 'string') return Timestamp.fromDate(new Date(date))
  return null
}