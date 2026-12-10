import { initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { initializeFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: (import.meta.env["VITE_FIREBASE_API_KEY"] as string | undefined) ?? "",
  authDomain: (import.meta.env["VITE_FIREBASE_AUTH_DOMAIN"] as string | undefined) ?? "",
  projectId: (import.meta.env["VITE_FIREBASE_PROJECT_ID"] as string | undefined) ?? "",
  storageBucket: (import.meta.env["VITE_FIREBASE_STORAGE_BUCKET"] as string | undefined) ?? "",
  messagingSenderId: (import.meta.env["VITE_FIREBASE_MESSAGING_SENDER_ID"] as string | undefined) ?? "",
  appId: (import.meta.env["VITE_FIREBASE_APP_ID"] as string | undefined) ?? "",
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const isBrowser = typeof window !== "undefined";
const app = isBrowser && isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

/** null khi chạy SSR hoặc chưa cấu hình .env.local → tự động dùng localStorage */
export const db: Firestore | null = app
  ? initializeFirestore(app, { ignoreUndefinedProperties: true })
  : null;

/** Firebase Auth đăng nhập bằng Google/Gmail */
export const auth: Auth | null = app ? getAuth(app) : null;

/** Collection riêng cho TOEIC Part 7 (dùng chung Firebase project với toanlop5) */
export const TOEIC_PROGRESS_COLLECTION = "toeic_progress";
