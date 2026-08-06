/**
 * AuthContext - Manages Firebase authentication state and user profile
 */

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth'
import { auth, ADMIN_SIGNUP_CODE } from '../lib/firebase'
import {
  createUserDocument,
  getUserDocument,
  subscribeToUserDocument,
} from '../lib/firestore'
import { ROLES } from '../lib/rbac'

const AuthContext = createContext({})

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null) // Firebase Auth user
  const [userProfile, setUserProfile] = useState(null) // Firestore user document
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const isSigningUpRef = useRef(false)

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)
      if (!user) {
        setUserProfile(null)
        setLoading(false)
      }
    })
    return unsubscribeAuth
  }, [])

  // Subscribe to Firestore user document when auth user changes
  useEffect(() => {
    if (!currentUser) return

    setLoading(true)

    const timeoutId = setTimeout(() => {
      setLoading(false)
    }, 10000)

    const unsubscribeDoc = subscribeToUserDocument(
      currentUser.uid,
      async (profile) => {
        clearTimeout(timeoutId)
        if (!profile) {
          // 1. If currently in signup flow, do not auto sign out
          if (isSigningUpRef.current) {
            return
          }
          // 2. If user was created within the last 15 seconds, give Firestore a moment to save doc
          const creationTime = currentUser.metadata?.creationTime
            ? new Date(currentUser.metadata.creationTime).getTime()
            : 0
          if (creationTime && Date.now() - creationTime < 15000) {
            return
          }

          console.warn('User profile does not exist in database (deleted by admin). Signing out.')
          try {
            await signOut(auth)
          } catch (err) {
            console.error('Sign out error:', err)
          }
          setCurrentUser(null)
          setUserProfile(null)
          setAuthError('Your account has been deleted by an administrator.')
          setLoading(false)
          return
        }
        setUserProfile(profile)
        setLoading(false)
      },
      (error) => {
        clearTimeout(timeoutId)
        console.error('Firestore subscription error:', error)
        setUserProfile(null)
        setLoading(false)
      }
    )

    return () => {
      clearTimeout(timeoutId)
      unsubscribeDoc()
    }
  }, [currentUser])

  /**
   * Sign up a new user
   * - If role is admin or admin code is provided, check admin code match
   */
  const signup = useCallback(async (email, password, displayName, adminCode = '', requestedRole = null) => {
    const cleanEmail = email.trim().toLowerCase()
    const isSelectingAdmin = requestedRole === ROLES.ADMIN || (adminCode && adminCode.trim() === ADMIN_SIGNUP_CODE)

    if (requestedRole === ROLES.ADMIN) {
      if (!adminCode || adminCode.trim() !== ADMIN_SIGNUP_CODE) {
        throw new Error('Invalid Admin Passcode. The correct passcode is required to register as Administrator.')
      }
    }

    isSigningUpRef.current = true

    try {
      let user
      try {
        // Create auth account
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password)
        user = credential.user
      } catch (authErr) {
        if (authErr.code === 'auth/email-already-in-use') {
          // Check if this user exists in Firestore
          const usersSnap = await getDocs(query(collection(db, 'users'), where('email', '==', cleanEmail)))
          if (usersSnap.empty) {
            // User was deleted from Firestore by Admin, but Auth record remained.
            // Sign in to reclaim the auth account and update credentials
            try {
              const cred = await signInWithEmailAndPassword(auth, cleanEmail, password)
              user = cred.user
            } catch (loginErr) {
              throw new Error('An account with this email address already exists. Only one person can register with one email ID.')
            }
          } else {
            throw authErr
          }
        } else {
          throw authErr
        }
      }

      // Update display name in Firebase Auth
      await updateProfile(user, { displayName })

      const isAdmin = isSelectingAdmin && adminCode.trim() === ADMIN_SIGNUP_CODE

      // Create user document in Firestore
      await createUserDocument(user.uid, {
        email: cleanEmail,
        displayName,
        role: isAdmin ? ROLES.ADMIN : null,
        requestedRole: isAdmin ? null : requestedRole,
        status: isAdmin ? 'active' : 'pending',
      })

      // Immediately fetch newly created profile
      const newProfile = await getUserDocument(user.uid)
      if (newProfile) {
        setUserProfile(newProfile)
      }

      return user
    } catch (firestoreError) {
      console.error('Firestore write error during signup:', firestoreError)
      throw firestoreError
    } finally {
      // Small timeout before resetting ref to ensure initial snapshot subscription completes
      setTimeout(() => {
        isSigningUpRef.current = false
      }, 2000)
    }
  }, [])

  /**
   * Log in an existing user
   */
  const login = useCallback(async (email, password) => {
    const credential = await signInWithEmailAndPassword(auth, email, password)
    return credential.user
  }, [])

  /**
   * Log out the current user
   */
  const logout = useCallback(async () => {
    await signOut(auth)
  }, [])

  /**
   * Combined user object with auth + profile data
   */
  const user = currentUser
    ? {
        uid: currentUser.uid,
        email: currentUser.email,
        displayName: userProfile?.displayName || currentUser.displayName,
        role: userProfile?.role || null,
        status: userProfile?.status || 'pending',
        ...userProfile,
      }
    : null

  const value = {
    user,
    currentUser,
    userProfile,
    loading,
    authError,
    setAuthError,
    signup,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}