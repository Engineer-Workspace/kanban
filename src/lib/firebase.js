import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Admin signup code from environment
export const ADMIN_SIGNUP_CODE = import.meta.env.VITE_ADMIN_SIGNUP_CODE || 'kanbanimatiz2026'

// Initialize Firebase
const app = initializeApp(firebaseConfig)

// Initialize Auth, Firestore, and Functions
export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app)
export const deleteUserAuthCallable = httpsCallable(functions, 'deleteUserAccount')
export const reinitializeAuthCallable = httpsCallable(functions, 'reinitializeDatabaseAuth')

export default app