// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import { previewPDF, sharePDF } from "@/data/transfer";
import React, { useState, useCallback, useRef } from "react";
import { Alert, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import { Page, Header, Card, Field, Action, s } from "@/components/ui";
import { useAppSelector, errorText, refresh, syncQCProgress } from "@/store";
import {
  finalizeInspection,
  listInspectionReports,
  openAmendment,
  type Signatory,
} from "@/data/database";
const blank = (): Signatory => ({
  name: "",
  nip: "",
  position: "",
  date: new Date().toISOString().slice(0, 10),
});
export default function Reports() {
  const { user, sheets, units, active } = useAppSelector((r) => r.engtest);
  const [sid, setSid] = useState(""),
    [tools, setTools] = useState(""),
    [checked, setChecked] = useState(blank),
    [approved, setApproved] = useState(blank),
    [busy, setBusy] = useState(false),
    [reports, setReports] = useState<
      Awaited<ReturnType<typeof listInspectionReports>>
    >([]);
  const pdfLock = useRef(false);
  const [amendId, setAmendId] = useState(""),
    [reason, setReason] = useState("");
  async function amend() {
    if (!user || busy) return;
    setBusy(true);
    try {
      await openAmendment(user.id, amendId, reason);
      setAmendId("");
      setReason("");
      await refresh(user.id);
      void syncQCProgress();
      await reload();
    } catch (e) {
      Alert.alert("Amendemen", errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const reload = useCallback(async () => {
    if (user) setReports(await listInspectionReports(user.id));
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      void reload().catch((e) => Alert.alert("Report", errorText(e)));
    }, [reload]),
  );
  async function finish() {
    if (!user || busy) return;
    setBusy(true);
    try {
      await finalizeInspection(user.id, sid, tools, checked, approved);
      setSid("");
      setTools("");
      setChecked(blank());
      setApproved(blank());
      await refresh(user.id);
      void syncQCProgress();
      await reload();
    } catch (e) {
      Alert.alert("Finalisasi", errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function openPDF(id: string, mode: "preview" | "share") {
    if (!user || busy || pdfLock.current) return;
    pdfLock.current = true;
    setBusy(true);
    try {
      await (mode === "preview" ? previewPDF : sharePDF)(user.id, id);
    } catch (e) {
      const msg = errorText(e);
      if (
        mode !== "preview" ||
        !/(cancel|printing did not complete)/i.test(msg)
      )
        Alert.alert("PDF", msg);
    } finally {
      pdfLock.current = false;
      setBusy(false);
    }
  }
  return (
    <Page
      header={<Header title="Inspection Report" />}
      onBack={sid && !busy ? () => setSid("") : undefined}
    >
      {sid ? (
        <Card>
          <Text style={s.h2}>{sheets.find((x) => x.id === sid)?.title}</Text>
          <Text style={s.strong}>Alat ukur, nomor seri dan kalibrasi</Text>
          <Field multiline value={tools} onChangeText={setTools} />
          {[
            { label: "Checked By", value: checked, set: setChecked },
            { label: "Approved By", value: approved, set: setApproved },
          ].map((p) => (
            <React.Fragment key={p.label}>
              <Text style={s.h2}>{p.label}</Text>
              {(["name", "nip", "position", "date"] as const).map((k) => (
                <Field
                  key={k}
                  placeholder={
                    {
                      name: "Nama",
                      nip: "NIP",
                      position: "Jabatan",
                      date: "YYYY-MM-DD",
                    }[k]
                  }
                  value={p.value[k]}
                  onChangeText={(v) => p.set((old) => ({ ...old, [k]: v }))}
                />
              ))}
            </React.Fragment>
          ))}
          <Action
            title="Finalisasi"
            busy={busy}
            onPress={() =>
              Alert.alert(
                "Finalisasi",
                "Kunci hasil inspeksi? Identitas manual bukan tanda tangan elektronik. Status hasil bukan persetujuan kelayakan kereta.",
                [
                  { text: "Batal" },
                  { text: "Finalisasi", onPress: () => void finish() },
                ],
              )
            }
          />
        </Card>
      ) : (
        <>
          <Text style={s.h2}>Form aktif</Text>
          {sheets
            .filter(
              (f) =>
                units.some(
                  (u) => u.id === f.unit_id && u.project_id === active,
                ) &&
                !reports.some((r) => r.sheet_id === f.id && !r.amendment_open),
            )
            .map((f) => (
              <Card key={f.id}>
                <Text style={s.strong}>{f.title}</Text>
                <Text style={s.caption}>
                  {units.find((u) => u.id === f.unit_id)?.product_no} ·{" "}
                  {f.document_no}
                </Text>
                <Action
                  title="Finalisasi"
                  secondary
                  onPress={() => setSid(f.id)}
                />
              </Card>
            ))}
          <Text style={s.h2}>Arsip final</Text>
          {!reports.length ? (
            <Text style={s.caption}>Belum ada laporan final.</Text>
          ) : null}
          {reports.map((r) => {
            const p = JSON.parse(r.payload);
            return (
              <Card key={r.id}>
                <Text style={s.strong}>{p.sheet.title}</Text>
                <Text style={s.caption}>
                  {p.status} · Revisi {r.revision} · {p.created_at}
                </Text>
                {!r.amendment_open &&
                reports.find((x) => x.sheet_id === r.sheet_id)?.id === r.id ? (
                  <Action
                    title="Buka amendemen"
                    secondary
                    onPress={() => {
                      setAmendId(r.sheet_id);
                      setReason("");
                    }}
                  />
                ) : null}
                {amendId === r.sheet_id &&
                reports.find((x) => x.sheet_id === r.sheet_id)?.id === r.id ? (
                  <>
                    <Field
                      multiline
                      placeholder="Alasan koreksi wajib"
                      value={reason}
                      onChangeText={setReason}
                    />
                    <Action
                      title="Simpan amendemen"
                      busy={busy}
                      disabled={!reason.trim()}
                      onPress={() => void amend()}
                    />
                    <Action
                      title="Batal"
                      secondary
                      onPress={() => setAmendId("")}
                    />
                  </>
                ) : null}
                <Action
                  title="Preview PDF"
                  disabled={busy}
                  onPress={() => void openPDF(r.id, "preview")}
                />
                <Action
                  title="Bagikan PDF"
                  secondary
                  disabled={busy}
                  onPress={() => void openPDF(r.id, "share")}
                />
              </Card>
            );
          })}
        </>
      )}
    </Page>
  );
}
