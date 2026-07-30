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
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore'
import { db } from './firebase'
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
 * @returns {function} unsubscribe
 */
export function subscribeToUserDocument(uid, callback) {
  const userRef = doc(db, 'users', uid)
  return onSnapshot(userRef, (snap) => {
    if (snap.exists()) {
      callback({ uid: snap.id, ...snap.data() })
    } else {
      callback(null)
    }
  })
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
 * Update a task
 * @param {string} taskId
 * @param {object} data
 */
export async function updateTask(taskId, data) {
  const taskRef = doc(db, 'tasks', taskId)
  await updateDoc(taskRef, {
    ...data,
    updatedAt: serverTimestamp(),
  })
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
  if (timestamp instanceof Date) return timestamp
  if (timestamp?.toDate) return timestamp.toDate()
  if (typeof timestamp === 'string') return new Date(timestamp)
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