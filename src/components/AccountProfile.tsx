// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useState } from "react";
import { Alert, Text } from "react-native";
import { signOut } from "firebase/auth";
import { requireAuth, message } from "@/firebase/config";
import { Page, Header, Card, Action, Field, s } from "@/components/ui";
import { useAppSelector, updateProfile, errorText } from "@/store";
import { clearPDFCache } from "@/data/transfer";

export default function Profile() {
  const { user, account, role } = useAppSelector((r) => r.engtest);
  const [editing, setEditing] = useState(false),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false);
  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      await updateProfile({ name, email: account?.email || "" });
      setEditing(false);
    } catch (e) {
      Alert.alert("Profil", errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      if (account) await clearPDFCache(account.uid).catch(() => {});
      await signOut(requireAuth());
    } catch (e) {
      Alert.alert("Akun", message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page header={<Header title="Profile" />}>
      <Card>
        <Text style={s.h2}>
          {role === "QE" ? "Nama Quality Engineer" : "Nama teknisi"}
        </Text>
        {editing ? (
          <>
            <Field
              accessibilityLabel="Nama"
              value={name}
              onChangeText={setName}
              maxLength={120}
              editable={!busy}
            />
            <Action
              title="Simpan"
              busy={busy}
              disabled={!name.trim()}
              onPress={() => void save()}
            />
            <Action
              title="Batal"
              secondary
              disabled={busy}
              onPress={() => setEditing(false)}
            />
          </>
        ) : (
          <>
            <Text style={s.strong}>{user?.name}</Text>
            <Action
              title="Edit nama"
              secondary
              onPress={() => {
                setName(user?.name || "");
                setEditing(true);
              }}
            />
          </>
        )}
      </Card>
      <Card>
        <Text style={s.h2}>Akun</Text>
        <Text style={s.text}>{account?.email}</Text>
        <Text style={s.strong}>
          {role === "QE" ? "Quality Engineer (QE)" : "Quality Control (QC)"}
        </Text>
        <Action
          title="Keluar"
          secondary
          disabled={busy}
          onPress={() =>
            Alert.alert(
              "Keluar dari akun?",
              "Data lokal tetap tersimpan untuk akun ini.",
              [
                { text: "Batal", style: "cancel" },
                { text: "Keluar", onPress: () => void logout() },
              ],
            )
          }
        />
      </Card>
    </Page>
  );
}
