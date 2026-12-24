// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, getFirestore } from "firebase/firestore/lite";
import { requireAuth, requireUser } from "./config";
import { cachedRole, decodeRole, type Role } from "@/core/access";

export async function readRole(uid: string): Promise<Role | null> {
  requireUser(uid);
  const key = "engtest.role." + uid;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    // Firestore Lite reads from the server. A first login needs connectivity.
    const request = getDoc(doc(getFirestore(requireAuth().app), "roles", uid));
    const snap = await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () =>
            reject(
              Object.assign(new Error("Role request timeout"), {
                code: "deadline-exceeded",
              }),
            ),
          8000,
        );
      }),
    ]);
    requireUser(uid);
    const role = snap.exists() ? decodeRole(snap.data().role) : null;
    if (role)
      await AsyncStorage.setItem(
        key,
        JSON.stringify({ uid, role, verifiedAt: Date.now() }),
      ).catch(() => {});
    else await AsyncStorage.removeItem(key).catch(() => {});
    requireUser(uid);
    return role;
  } catch (e) {
    requireUser(uid);
    const code = (e as { code?: string })?.code;
    if (
      code === "unavailable" ||
      code === "deadline-exceeded" ||
      code === "auth/network-request-failed"
    ) {
      const raw = await AsyncStorage.getItem(key).catch(() => null);
      requireUser(uid);
      const previous = cachedRole(raw, uid);
      if (previous) return previous;
      throw Error("Hubungkan internet untuk memverifikasi akses akun.");
    }
    // Never reuse cached privilege after an explicit authorization failure.
    await AsyncStorage.removeItem(key).catch(() => {});
    throw e;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
