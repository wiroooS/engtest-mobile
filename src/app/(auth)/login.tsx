// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.

import React, { useRef, useState } from "react";
import { Text, View } from "react-native";

import { router } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";

import { Action, BrandLogo, Card, C, Field, Page, s } from "@/components/ui";
import {
  configured,
  configError,
  message,
  requireAuth,
} from "@/firebase/config";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function submit() {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError("");

    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
        throw Error("Isi email dan kata sandi.");
      }

      await signInWithEmailAndPassword(requireAuth(), email.trim(), password);
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Page>
      <View style={{ paddingVertical: 24, gap: 8 }}>
        <BrandLogo width={184} />
        <Text style={{ fontSize: 38, fontWeight: "800", color: C.ink }}>
          ENGTest
        </Text>
        <Text style={{ color: C.brandBlue, fontSize: 16 }}>
          Railway Test & Commissioning
        </Text>
      </View>

      <Card>
        <Text style={s.h2}>Masuk</Text>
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

        {configError || error ? (
          <Text style={{ color: C.fail }}>{configError || error}</Text>
        ) : null}

        <Action
          title="Masuk"
          busy={busy}
          disabled={!configured}
          onPress={() => void submit()}
        />
        <Action
          title="Daftar akun"
          secondary
          disabled={busy || !configured}
          onPress={() => router.push("/register")}
        />
      </Card>
    </Page>
  );
}
