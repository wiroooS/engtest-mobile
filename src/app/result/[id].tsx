// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import {
  displaySection,
  displayInstruction,
  displayItemText,
  attemptLabel,
} from "@/core/presentation";
import React, { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Page,
  Header,
  Card,
  Badge,
  Action,
  Field,
  Choices,
  s,
  C,
} from "@/components/ui";
import { useAppSelector } from "@/store";
import {
  FINDING_STATES,
  normalizeFinding,
  type Finding,
  type FindingState,
} from "@/core/finding";
import { message } from "@/firebase/config";
export default function ResultDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Detail
      key={typeof id === "string" ? id : "invalid"}
      id={typeof id === "string" ? id : undefined}
    />
  );
}
function Detail({ id }: { id: string | undefined }) {
  const { user, results, cases } = useAppSelector((r) => r.engtest);
  const result =
    typeof id === "string"
      ? results.find((r) => r.id === id && r.owner_id === user?.id)
      : undefined;
  const item = cases.find(
    (c) => c.id === (result?.case_id ?? result?.test_case_id),
  );
  const [record, setRecord] = useState<Finding | null>(null),
    [loaded, setLoaded] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [note, setNote] = useState(""),
    [status, setStatus] = useState<FindingState>("OPEN");
  const lock = useRef(false);
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace("/history");
  }
  function apply(value: Finding | null) {
    setRecord(value);
    setNote(value?.note || "");
    setStatus(value?.status || "OPEN");
    setLoaded(true);
  }
  async function operate(op: "read" | "save" | "delete") {
    if (!user || !result || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const cloud = await import("@/data/findings");
      if (op === "read") apply(await cloud.readFinding(user.id, result.id));
      else if (op === "save") {
        if (!loaded) throw Error("Muat catatan terlebih dahulu.");
        const input = normalizeFinding({ note, status });
        apply(
          await cloud.saveFinding(
            user.id,
            result.id,
            input,
            record?.revision ?? null,
          ),
        );
      } else {
        if (!record) throw Error("Catatan belum tersedia.");
        await cloud.deleteFinding(user.id, result.id, record.revision);
        apply(null);
      }
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!result)
    return (
      <Page header={<Header title="Detail inspeksi" />} onBack={back}>
        <Card>
          <Text style={s.text}>Rekaman tidak tersedia pada akun ini.</Text>
          <Action title="History" onPress={back} />
        </Card>
      </Page>
    );
  return (
    <Page
      header={<Header title="Detail inspeksi" />}
      onBack={() => {
        if (!busy) back();
      }}
    >
      <Card>
        <View style={s.between}>
          <Text style={[s.h2, s.flex]}>
            {item ? displayItemText(item.name) : "Hasil pengujian"}
          </Text>
          <Badge text={result.status} />
        </View>
        <Text style={s.caption}>
          {item?.subsystem} · No. {item?.code || result.test_case_id} ·{" "}
          {attemptLabel(result.attempt_no)}
        </Text>
        <Text style={s.strong}>Actual: {result.actual}</Text>
        {result.note ? <Text style={s.text}>{result.note}</Text> : null}
        <Text style={s.caption}>
          {new Date(result.executed_at).toLocaleString("id-ID")}
        </Text>
      </Card>
      <Card>
        <Text style={s.h2}>Tindak lanjut QC</Text>
        <Action
          title="Muat catatan cloud"
          secondary
          disabled={busy}
          onPress={() => {
            if (
              !loaded ||
              (note === (record?.note || "") &&
                status === (record?.status || "OPEN"))
            ) {
              void operate("read");
            } else
              Alert.alert(
                "Muat ulang?",
                "Perubahan yang belum disimpan akan hilang.",
                [
                  { text: "Batal", style: "cancel" },
                  { text: "Muat", onPress: () => void operate("read") },
                ],
              );
          }}
        />
        {loaded ? (
          <>
            <Text style={s.caption}>
              {record ? "Revisi " + record.revision : "Belum ada catatan cloud"}
            </Text>
            <Text style={s.strong}>Catatan</Text>
            <Field
              value={note}
              onChangeText={setNote}
              editable={!busy}
              multiline
              maxLength={500}
            />
            <Text style={s.strong}>Status</Text>
            <Choices
              values={FINDING_STATES}
              value={status}
              onChange={(value) => {
                if (!busy) setStatus(value);
              }}
            />
            <Action
              title={record ? "Perbarui catatan" : "Tambah catatan"}
              busy={busy}
              disabled={!note.trim()}
              onPress={() =>
                Alert.alert(
                  "Simpan ke Firebase?",
                  "Kirim hanya catatan yang diizinkan. Foto dan hasil inspeksi tetap lokal.",
                  [
                    { text: "Batal", style: "cancel" },
                    { text: "Simpan", onPress: () => void operate("save") },
                  ],
                )
              }
            />
            {record ? (
              <Action
                title="Hapus catatan cloud"
                secondary
                disabled={busy}
                onPress={() =>
                  Alert.alert(
                    "Hapus catatan?",
                    "Hasil inspeksi asli tetap tersimpan.",
                    [
                      { text: "Batal", style: "cancel" },
                      {
                        text: "Hapus",
                        style: "destructive",
                        onPress: () => void operate("delete"),
                      },
                    ],
                  )
                }
              />
            ) : null}
          </>
        ) : busy ? (
          <Text style={s.caption}>Memuat…</Text>
        ) : null}
        {error ? <Text style={{ color: C.fail }}>{error}</Text> : null}
      </Card>
    </Page>
  );
}
