/**
 * AuthContext - Manages Firebase authentication state and user profile
 */

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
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

    // Timeout fallback: if Firestore doesn't respond in 10 seconds, stop loading
    // This prevents infinite loading if Firestore rules block access
    const timeoutId = setTimeout(() => {
      setLoading(false)
    }, 10000)

    const unsubscribeDoc = subscribeToUserDocument(
      currentUser.uid,
      async (profile) => {
        clearTimeout(timeoutId)
        // If profile doesn't exist, auto-create it (fallback)
        if (!profile) {
          try {
            await createUserDocument(currentUser.uid, {
              email: currentUser.email,
              displayName: currentUser.displayName || '',
              role: null,
              status: 'pending',
            })
          } catch (err) {
            console.error('Auto-create profile failed:', err)
          }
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
   * - If admin code is provided and matches, register as admin with active status
   * - Otherwise, register as pending (awaiting admin approval)
   */
  const signup = useCallback(async (email, password, displayName, adminCode = '', requestedRole = null) => {
    // Create auth account
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    const user = credential.user

    // Update display name in Firebase Auth
    await updateProfile(user, { displayName })

    // Determine if this is an admin signup
    const isAdmin = adminCode && adminCode === ADMIN_SIGNUP_CODE

    // Create user document in Firestore
    // If this fails (e.g., Firestore rules), we still have the auth account
    // The error will be caught by the caller
    try {
      await createUserDocument(user.uid, {
        email,
        displayName,
        role: isAdmin ? ROLES.ADMIN : null,
        requestedRole: isAdmin ? null : requestedRole,
        status: isAdmin ? 'active' : 'pending',
      })
    } catch (firestoreError) {
      console.error('Firestore write error during signup:', firestoreError)
      // Throw a more descriptive error
      throw new Error(
        'Account created but profile save failed. Please check Firestore security rules in Firebase Console. ' +
        'Make sure to deploy the firestore.rules file. Error: ' + firestoreError.message
      )
    }

    return user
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
    signup,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}