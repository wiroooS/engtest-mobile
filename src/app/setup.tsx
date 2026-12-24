// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useState } from "react";
import { Alert, Text, View } from "react-native";
import { updateProfile, errorText, useAppSelector } from "@/store";
import { Page, Card, Field, Action, BrandLogo, C, s } from "@/components/ui";
import { IDENTITY } from "@/core/identity";
import { signOut } from "firebase/auth";
import { requireAuth } from "@/firebase/config";
export default function Setup() {
  const account = useAppSelector((r) => r.engtest.account);
  const [name, setName] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      await updateProfile({ name, email: account?.email || "" });
    } catch (e) {
      Alert.alert("Profil", errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      <View
        style={{
          backgroundColor: C.white,
          borderBottomWidth: 1,
          borderBottomColor: C.line,
          paddingVertical: 24,
          gap: 8,
          marginTop: 12,
        }}
      >
        <BrandLogo width={184} />
        <View
          style={{
            width: 42,
            height: 4,
            backgroundColor: C.brandRed,
            borderRadius: 2,
            marginTop: 12,
          }}
        />
        <Text style={{ color: C.ink, fontSize: 38, fontWeight: "800" }}>
          {IDENTITY.name}
        </Text>
        <Text style={{ color: C.brandBlue, fontSize: 16 }}>
          Railway Test & Commissioning
        </Text>
        <Text style={{ color: C.muted }}>{IDENTITY.owner}</Text>
      </View>
      <Card>
        <Text style={s.h2}>Profil akun</Text>
        <Text style={s.strong}>Nama lengkap</Text>
        <Field
          accessibilityLabel="Nama lengkap"
          value={name}
          onChangeText={setName}
          maxLength={120}
        />
        <Text style={s.text}>{account?.email}</Text>
        <Action
          title="Mulai"
          disabled={!name.trim()}
          busy={busy}
          onPress={() => void submit()}
        />
        <Action
          title="Keluar"
          secondary
          disabled={busy}
          onPress={() =>
            void signOut(requireAuth()).catch((e) =>
              Alert.alert("Akun", errorText(e)),
            )
          }
        />
      </Card>
      <Text style={s.caption}>
        v{IDENTITY.version} · Build {IDENTITY.build}
      </Text>
    </Page>
  );
}
