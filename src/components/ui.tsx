// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { type ReactNode } from "react";
import {
  ActivityIndicator,
  PanResponder,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ColorValue,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { C } from "@/core/theme";
export { C };
export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  page: { padding: 16, paddingBottom: 24, gap: 12 },
  heading: { fontSize: 26, fontWeight: "700", color: C.ink },
  caption: { fontSize: 13, color: C.muted, lineHeight: 19 },
  h2: { fontSize: 17, fontWeight: "700", color: C.ink },
  text: { fontSize: 14, color: C.ink, lineHeight: 21 },
  strong: { fontSize: 15, fontWeight: "600", color: C.ink },
  card: {
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: C.line,
    gap: 8,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  flex: { flex: 1 },
  input: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.inputLine,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: C.ink,
  },
  button: {
    borderRadius: 8,
    padding: 13,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  divider: { height: 1, backgroundColor: C.line },
});
const icons = {
  home: require("../../assets/icons/home.png"),
  testing: require("../../assets/icons/testing.png"),
  history: require("../../assets/icons/history.png"),
  profile: require("../../assets/icons/profile.png"),
  camera: require("../../assets/icons/camera.png"),
  gallery: require("../../assets/icons/gallery.png"),
  trash: require("../../assets/icons/trash.png"),
  save: require("../../assets/icons/save.png"),
};
export type IconName = keyof typeof icons;
export function Icon({
  name,
  color = C.brandBlue,
}: {
  name: IconName;
  color?: ColorValue;
}) {
  return (
    <Image
      source={icons[name]}
      accessible={false}
      style={{ width: 24, height: 24, tintColor: color }}
    />
  );
}
export function Page({
  children,
  header,
  footer,
  onBack,
}: {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
}) {
  const gesture = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) =>
      !!onBack && g.dx > 24 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
    onPanResponderRelease: (_, g) => {
      if (g.dx > 65 && Math.abs(g.dx) > 2 * Math.abs(g.dy)) onBack?.();
    },
  });
  return (
    <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
      {header ? (
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 9,
            borderBottomWidth: 1,
            borderBottomColor: C.line,
            backgroundColor: C.white,
          }}
        >
          {header}
        </View>
      ) : null}
      <ScrollView
        {...gesture.panHandlers}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.page}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderTopWidth: 1,
            borderTopColor: C.line,
            backgroundColor: C.white,
          }}
        >
          {footer}
        </View>
      ) : null}
    </SafeAreaView>
  );
}
export function Header({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={[s.between, { minHeight: 44 }]}>
      <View style={[s.flex, { gap: 2 }]}>
        <Text style={{ fontSize: 12, fontWeight: "700", color: C.brandBlue }}>
          ENG<Text style={{ color: C.primary }}>Test</Text>
        </Text>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 20, fontWeight: "700", color: C.ink }}
        >
          {title}
        </Text>
        {sub ? <Text style={s.caption}>{sub}</Text> : null}
      </View>
      <BrandLogo width={80} />
    </View>
  );
}
export function Card({ children }: { children: ReactNode }) {
  return <View style={s.card}>{children}</View>;
}
export function Field(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      placeholderTextColor={C.muted}
      style={[
        s.input,
        props.multiline && { minHeight: 90, textAlignVertical: "top" },
        props.style,
      ]}
    />
  );
}
export function Action({
  title,
  onPress,
  secondary = false,
  disabled = false,
  busy = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          backgroundColor: secondary ? C.white : C.primary,
          borderWidth: secondary ? 1 : 0,
          borderColor: C.blueLine,
          opacity: disabled || busy ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? C.brandBlue : C.white} />
      ) : (
        <View style={[s.row, { justifyContent: "center" }]}>
          {icon ? (
            <Icon name={icon} color={secondary ? C.brandBlue : C.white} />
          ) : null}
          <Text
            style={{
              flexShrink: 1,
              fontSize: 14,
              fontWeight: "700",
              color: secondary ? C.brandBlue : C.white,
              textAlign: "center",
            }}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
export function Badge({ text }: { text: string }) {
  const ok = text === "PASS" || text === "OK",
    nok = text === "FAIL" || text === "NOK";
  const color = ok ? C.pass : nok ? C.fail : C.pending;
  const background = ok ? C.passTint : nok ? C.failTint : C.pendingTint;
  return (
    <View
      style={{
        backgroundColor: background,
        borderRadius: 5,
        paddingHorizontal: 8,
        paddingVertical: 5,
        alignSelf: "flex-start",
      }}
    >
      <Text style={{ color, fontSize: 12, fontWeight: "700" }}>{text}</Text>
    </View>
  );
}
export function Choices<T extends string>({
  values,
  value,
  onChange,
}: {
  values: readonly T[];
  value: string;
  onChange: (value: T) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
      {values.map((v) => (
        <Pressable
          key={v}
          accessibilityRole="radio"
          accessibilityState={{ selected: v === value }}
          onPress={() => onChange(v)}
          style={{
            borderWidth: 1,
            borderColor: v === value ? C.brandBlue : C.line,
            borderRadius: 7,
            minHeight: 48,
            justifyContent: "center",
            padding: 10,
            backgroundColor: v === value ? C.blueTint : C.white,
          }}
        >
          <Text
            style={{
              fontSize: 13,
              color: v === value ? C.brandBlue : C.ink,
              fontWeight: "600",
            }}
          >
            {v}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Progress({ fraction }: { fraction: number }) {
  return (
    <View
      style={{
        height: 8,
        borderRadius: 6,
        backgroundColor: C.blueLine,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`,
          height: "100%",
          backgroundColor: C.brandBlue,
        }}
      />
    </View>
  );
}

// Keep the supplied logo proportions. Metro bundles the original WebP locally.
export function BrandLogo({ width = 132 }: { width?: number }) {
  return (
    <Image
      source={require("../../assets/reka-logo.webp")}
      accessibilityLabel="REKA INKA Group"
      resizeMode="contain"
      style={{ width, height: (width * 725) / 2048 }}
    />
  );
}
