// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import {
  displaySection,
  displayInstruction,
  displayItemText,
  attemptLabel,
} from "@/core/presentation";
import React, { useState, useRef } from "react";
import { Alert, FlatList, Image, Modal, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Header, Card, Badge, Choices, Action, C, s } from "@/components/ui";
import { useAppSelector, errorText } from "@/store";
import { getResultPhoto } from "@/data/database";
import { photoUri } from "@/core/evidence";
import { unitLabel, expectedLabel } from "@/core/sheets";
export default function History() {
  const { user, projects, units, sheets, results, cases, active } =
    useAppSelector((r) => r.engtest);
  const [filter, setFilter] = useState<"SEMUA" | "PASS" | "FAIL">("SEMUA"),
    [scope, setScope] = useState<"SEMUA PROJECT" | "PROJECT AKTIF">(
      "SEMUA PROJECT",
    );
  const [preview, setPreview] = useState<{
      title: string;
      image: string;
    } | null>(null),
    [loading, setLoading] = useState<string | null>(null);
  const loadingLock = useRef(false);
  const rows = results.filter(
    (r) =>
      (filter === "SEMUA" || r.status === filter) &&
      (scope === "SEMUA PROJECT" || r.project_id === active),
  );
  async function viewPhoto(id: string, title: string) {
    if (!user || loadingLock.current) return;
    loadingLock.current = true;
    setLoading(id);
    try {
      const photo = await getResultPhoto(user.id, id);
      if (!photo) throw new Error("Foto tidak tersedia.");
      setPreview({ title, image: photo });
    } catch (e) {
      Alert.alert("Foto bukti", errorText(e));
    } finally {
      loadingLock.current = false;
      setLoading(null);
    }
  }
  return (
    <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 9,
          borderBottomWidth: 1,
          borderBottomColor: C.line,
          backgroundColor: C.white,
        }}
      >
        <Header title="History" />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Card>
            <Choices
              values={["SEMUA", "PASS", "FAIL"] as const}
              value={filter}
              onChange={setFilter}
            />
            <Choices
              values={["SEMUA PROJECT", "PROJECT AKTIF"] as const}
              value={scope}
              onChange={setScope}
            />
            <Text style={s.caption}>{rows.length} hasil</Text>
          </Card>
        }
        renderItem={({ item: r }) => {
          const p = projects.find((p) => p.id === r.project_id),
            c = cases.find((c) => c.id === (r.case_id ?? r.test_case_id)),
            sheet = sheets.find((f) => f.id === c?.sheet_id),
            u = units.find((x) => x.id === sheet?.unit_id);
          return (
            <Card>
              <View style={s.between}>
                <Text style={s.caption}>
                  No. {c?.code || r.test_case_id} · Rev. {r.procedure_revision}{" "}
                  · {attemptLabel(r.attempt_no)}
                </Text>
                <Badge text={r.status} />
              </View>
              <Text style={s.h2}>
                {c ? displayItemText(c.name) : r.test_case_id}
              </Text>
              <Text style={s.caption}>
                {p?.name} · {p?.phase}
                {u ? " · " + unitLabel(u) : ""}
              </Text>
              {sheet ? (
                <Text style={s.caption}>
                  {sheet.title} · {sheet.document_no} ·{" "}
                  {c ? displaySection(c.section) : ""}
                </Text>
              ) : null}
              {c ? (
                <Text style={s.caption}>
                  Standard: {displayItemText(c.criteria)} · Expected:{" "}
                  {expectedLabel(c)}
                </Text>
              ) : null}
              <Text style={s.strong}>
                Actual: {r.actual}
                {c?.kind === "number" ? " " + c.unit : ""}
              </Text>
              {r.observed ? (
                <Text style={s.text}>Observasi: {r.observed}</Text>
              ) : null}
              {r.note ? <Text style={s.text}>{r.note}</Text> : null}
              {r.status === "FAIL" ? (
                <Text style={s.caption}>
                  NCR: {r.ncr_ref || "Belum tercatat"}
                </Text>
              ) : null}
              <Text style={s.caption}>
                Engineer: {r.engineer_name || "Tidak tercatat"}
              </Text>
              {r.has_photo ? (
                <Action
                  secondary
                  title="Lihat foto"
                  busy={loading === r.id}
                  disabled={loading !== null}
                  onPress={() =>
                    void viewPhoto(
                      r.id,
                      c ? displayItemText(c.name) : r.test_case_id,
                    )
                  }
                />
              ) : null}
              <Text style={s.caption}>
                {new Date(r.executed_at).toLocaleString("id-ID")}
              </Text>
              <Action
                title="Detail inspeksi"
                secondary
                onPress={() =>
                  router.push({
                    pathname: "/result/[id]",
                    params: { id: r.id },
                  })
                }
              />
            </Card>
          );
        }}
        ListEmptyComponent={
          <Card>
            <Text style={s.caption}>Tidak ada riwayat.</Text>
          </Card>
        }
      />
      <Modal
        visible={preview !== null}
        animationType="fade"
        onRequestClose={() => setPreview(null)}
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: C.bg, padding: 18, gap: 12 }}
        >
          <Header title="Foto bukti" sub={preview?.title} />
          {preview ? (
            <Image
              source={{ uri: photoUri(preview.image) }}
              accessibilityLabel="Foto bukti pengujian"
              resizeMode="contain"
              style={{
                flex: 1,
                width: "100%",
                backgroundColor: C.white,
                borderRadius: 12,
              }}
              onError={() => {
                setPreview(null);
                Alert.alert("Foto bukti", "Foto gagal ditampilkan.");
              }}
            />
          ) : null}
          <Action title="Tutup" onPress={() => setPreview(null)} />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
