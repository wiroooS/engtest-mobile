// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
// Pattern: P11 Firebase configuration and persisted authentication.
import { FirebaseError, getApp, getApps, initializeApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import {
  getAuth,
  initializeAuth,
  type Auth,
  type Persistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Firebase exposes this API in its native bundle, but its public typings
// may omit it. Keep the workaround local to this platform-specific API.
type NativeAuth = typeof FirebaseAuth & {
  getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
};
const { getReactNativePersistence } = FirebaseAuth as NativeAuth;

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
const hasConfig = !!(config.apiKey && config.projectId && config.appId);
function initialize() {
  if (!hasConfig)
    return { auth: null, error: "Isi konfigurasi Firebase pada .env.local." };
  if (typeof getReactNativePersistence !== "function") {
    return {
      auth: null,
      error:
        "Firebase Auth bundle React Native tidak tersedia. Jalankan aplikasi melalui Expo Go pada Android atau iOS.",
    };
  }
  try {
    const app = getApps().length ? getApp() : initializeApp(config);
    let auth: Auth;
    try {
      auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    } catch (e) {
      if (e instanceof FirebaseError && e.code === "auth/already-initialized")
        auth = getAuth(app);
      else throw e;
    }
    return { auth, error: null };
  } catch {
    return {
      auth: null,
      error: "Konfigurasi Firebase tidak valid. Periksa .env.local.",
    };
  }
}
const firebase = initialize();
export const auth = firebase.auth;
export const configError = firebase.error;
export const configured = !!auth;
export function requireAuth(): Auth {
  if (!auth) throw Error(configError || "Konfigurasi Firebase belum tersedia.");
  return auth;
}
export function requireUser(uid: string) {
  if (requireAuth().currentUser?.uid !== uid)
    throw Error("Sesi telah berubah. Masuk kembali.");
}
export function message(e: unknown): string {
  const code = e instanceof FirebaseError ? e.code : "";
  switch (code) {
    case "auth/invalid-email":
      return "Format email salah.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Email atau kata sandi salah.";
    case "auth/email-already-in-use":
      return "Email sudah terdaftar.";
    case "auth/weak-password":
      return "Kata sandi terlalu pendek.";
    case "auth/network-request-failed":
    case "unavailable":
    case "deadline-exceeded":
      return "Koneksi tidak tersedia. Draf lokal tetap tersimpan.";
    case "permission-denied":
      return "Akses cloud ditolak. Periksa akun dan Security Rules.";
    case "auth/operation-not-allowed":
      return "Aktifkan Email/Password di Firebase Console.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Coba lagi nanti.";
    default:
      return code
        ? "Operasi Firebase gagal (" + code + ")."
        : e instanceof Error
          ? e.message
          : "Terjadi kesalahan.";
  }
}
