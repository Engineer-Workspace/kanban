/**
 * Firebase Cloud Functions for KanbanFlow
 * Handles administrative actions requiring Firebase Admin SDK privileges
 * (such as deleting user accounts from Firebase Authentication)
 */

const functions = require('firebase-functions')
const admin = require('firebase-admin')

admin.initializeApp()

/**
 * Callable Cloud Function: deleteUserAccount
 * Allows an active Administrator to permanently delete a user from Firebase Authentication
 */
exports.deleteUserAccount = functions.https.onCall(async (data, context) => {
  // 1. Verify authentication
  if (!context.auth) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'You must be authenticated to perform this operation.'
    )
  }

  const callerUid = context.auth.uid

  // 2. Verify caller is an active Administrator in Firestore
  const callerDoc = await admin.firestore().collection('users').doc(callerUid).get()
  if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
    throw new functions.https.HttpsError(
      'permission-denied',
      'Only system administrators can delete user accounts.'
    )
  }

  const { targetUid } = data
  if (!targetUid) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Target user UID is required.'
    )
  }

  // 3. Verify target is not an Administrator
  const targetDoc = await admin.firestore().collection('users').doc(targetUid).get()
  if (targetDoc.exists && targetDoc.data().role === 'admin') {
    throw new functions.https.HttpsError(
      'permission-denied',
      'Administrator accounts cannot be deleted.'
    )
  }

  // 4. Delete user account from Firebase Authentication
  try {
    await admin.auth().deleteUser(targetUid)
    console.log(`Successfully deleted user ${targetUid} from Firebase Auth`)
  } catch (err) {
    console.error(`Error deleting user ${targetUid} from Firebase Auth:`, err)
  }

  // 5. Delete user document from Firestore users collection
  await admin.firestore().collection('users').doc(targetUid).delete()

  return { success: true, deletedUid: targetUid }
})

/**
 * Callable Cloud Function: reinitializeDatabaseAuth
 * Bulk deletes all non-admin user accounts from Firebase Authentication
 */
exports.reinitializeDatabaseAuth = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'You must be authenticated to perform this operation.'
    )
  }

  const callerUid = context.auth.uid
  const callerDoc = await admin.firestore().collection('users').doc(callerUid).get()
  if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
    throw new functions.https.HttpsError(
      'permission-denied',
      'Only system administrators can reinitialize the database.'
    )
  }

  // Delete all users from Firebase Auth except the performing Admin
  let pageToken
  let totalDeleted = 0

  do {
    const listUsersResult = await admin.auth().listUsers(1000, pageToken)
    const uidsToDelete = listUsersResult.users
      .map((u) => u.uid)
      .filter((uid) => uid !== callerUid)

    if (uidsToDelete.length > 0) {
      await admin.auth().deleteUsers(uidsToDelete)
      totalDeleted += uidsToDelete.length
    }
    pageToken = listUsersResult.pageToken
  } while (pageToken)

  console.log(`Reinitialized Firebase Auth: deleted ${totalDeleted} user accounts`)
  return { success: true, deletedCount: totalDeleted }
})
