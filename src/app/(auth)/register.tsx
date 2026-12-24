// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useState, useRef } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import {
  configured,
  configError,
  requireAuth,
  message,
} from "@/firebase/config";
import { Page, Header, Card, Field, Action, C, s } from "@/components/ui";
export default function Register() {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        throw Error("Format email tidak valid.");
      if (password.length < 6 || password !== confirmation)
        throw Error(
          "Kata sandi minimal 6 karakter dan konfirmasi harus sesuai.",
        );
      await createUserWithEmailAndPassword(
        requireAuth(),
        email.trim(),
        password,
      );
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Page header={<Header title="Daftar akun" />}>
      <Card>
        <Text style={s.strong}>Email</Text>
        <Field
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!busy}
        />
        <Text style={s.strong}>Kata sandi</Text>
        <Field
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          editable={!busy}
        />
        <Text style={s.strong}>Ulangi kata sandi</Text>
        <Field
          value={confirmation}
          onChangeText={setConfirmation}
          secureTextEntry
          editable={!busy}
        />
        {configError || error ? (
          <Text style={{ color: C.fail }}>{configError || error}</Text>
        ) : null}
        <Action
          title="Daftar"
          busy={busy}
          disabled={!configured}
          onPress={() => void submit()}
        />
        <Action
          title="Kembali"
          secondary
          disabled={busy}
          onPress={() => router.back()}
        />
      </Card>
    </Page>
  );
}
