// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Provider } from "react-redux";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, requireAuth, message } from "@/firebase/config";
import { store, useAppSelector, beginSession, boot } from "@/store";
import { C, Page, Card, Action, s } from "@/components/ui";

function Navigator() {
  const { authReady, ready, account, user, role, localError } = useAppSelector(
    (r) => r.engtest,
  );
  const [retrying, setRetrying] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!auth) {
      void beginSession(null);
      return;
    }
    return onAuthStateChanged(
      auth,
      (u) => {
        void beginSession(
          u ? { uid: u.uid, email: u.email || "" } : null,
        ).catch(() => {});
      },
      (e) => {
        setError(message(e));
        void beginSession(null);
      },
    );
  }, []);
  if (!authReady || !ready)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: C.bg,
        }}
      >
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  if (account && (localError || !role))
    return (
      <Page>
        <Card>
          <Text style={s.h2}>Akses akun</Text>
          <Text style={s.text}>
            {localError ||
              "Hubungi pengelola akun untuk mengaktifkan peran QC atau QE."}
          </Text>
          {error ? <Text style={s.text}>{error}</Text> : null}
          <Action
            title="Coba lagi"
            busy={retrying}
            onPress={() => {
              setRetrying(true);
              void boot()
                .catch((e) => setError(message(e)))
                .finally(() => setRetrying(false));
            }}
          />
          <Action
            title="Keluar"
            secondary
            disabled={retrying}
            onPress={() =>
              void signOut(requireAuth()).catch((e) => setError(message(e)))
            }
          />
        </Card>
      </Page>
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: C.bg },
      }}
    >
      <Stack.Protected guard={!account}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!account && !!role && !user}>
        <Stack.Screen name="setup" />
      </Stack.Protected>
      <Stack.Protected
        guard={!!account && role === "QC" && user?.id === account.uid}
      >
        <Stack.Screen name="(main)" />
        <Stack.Screen name="result/[id]" />
      </Stack.Protected>
      <Stack.Protected
        guard={!!account && role === "QE" && user?.id === account.uid}
      >
        <Stack.Screen name="(qe)" />
      </Stack.Protected>
    </Stack>
  );
}
export default function Layout() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Navigator />
      </SafeAreaProvider>
    </Provider>
  );
}
