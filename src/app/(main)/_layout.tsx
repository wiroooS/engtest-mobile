// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React from "react";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { C, Icon, type IconName } from "@/components/ui";
const tab = (title: string, name: IconName) => ({
  title,
  tabBarIcon: ({ color }: { color: ColorValue }) => (
    <Icon name={name} color={color} />
  ),
});
export default function Main() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.muted,
        sceneStyle: { backgroundColor: C.bg },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: C.white,
          borderTopColor: C.line,
          paddingTop: 4,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab("Home", "home")} />
      <Tabs.Screen name="projects" options={{ href: null }} />
      <Tabs.Screen name="testing" options={tab("Testing", "testing")} />
      <Tabs.Screen name="history" options={tab("History", "history")} />
      <Tabs.Screen name="reports" options={tab("Report", "history")} />
      <Tabs.Screen name="profile" options={tab("Profile", "profile")} />
    </Tabs>
  );
}
