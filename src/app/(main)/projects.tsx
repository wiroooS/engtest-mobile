// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import { displaySection, displayItemText } from "@/core/presentation";
import React, { useCallback, useRef, useState } from "react";
import { Alert, Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  Page,
  Header,
  Card,
  Field,
  Action,
  s,
  Badge,
  Progress,
  C,
} from "@/components/ui";
import {
  useAppSelector,
  refresh,
  errorText,
  selectProject,
  syncPublished,
} from "@/store";
import { readPublished } from "@/data/projectMaster";
import { localProjectId } from "@/core/projectMaster";
import { masterRevision } from "@/core/master";
import { registerQCUnit } from "@/data/database";
import { unitLabel } from "@/core/sheets";
import { summarize, inspectionStatus } from "@/core/catalog";

function UnitEditor({
  busy,
  cancel,
  save,
}: {
  busy: boolean;
  cancel: () => void;
  save: (trainset: string, product: string) => void;
}) {
  const [trainset, setTrainset] = useState(""),
    [product, setProduct] = useState("");
  return (
    <Card>
      <Text style={s.h2}>Tambah unit / kereta</Text>
      <Text style={s.strong}>Trainset (opsional)</Text>
      <Field value={trainset} onChangeText={setTrainset} maxLength={80} />
      <Text style={s.strong}>Nomor unit / lambung</Text>
      <Field value={product} onChangeText={setProduct} maxLength={80} />
      <Action
        title="Simpan unit"
        busy={busy}
        disabled={!product.trim()}
        onPress={() => save(trainset, product)}
      />
      <Action title="Batal" secondary disabled={busy} onPress={cancel} />
    </Card>
  );
}
export default function Projects() {
  const {
    user,
    projects,
    units,
    sheets,
    cases,
    results,
    published,
    catalogBusy,
    catalogLoaded,
    catalogError,
  } = useAppSelector((r) => r.engtest);
  const [pid, setPid] = useState<string | null>(null),
    [uid, setUid] = useState<string | null>(null),
    [sid, setSid] = useState<string | null>(null),
    [adding, setAdding] = useState(false),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useFocusEffect(
    useCallback(() => {
      void syncPublished();
    }, [user?.id]),
  );
  const remote = published.find((p) => localProjectId(p.id) === pid),
    p = projects.find((x) => x.id === pid && !x.archived),
    u = units.find((x) => x.id === uid && x.project_id === pid),
    sheet = sheets.find((x) => x.id === sid && x.unit_id === u?.id);
  async function add(trainset: string, product: string) {
    if (!user || !remote || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const latest = await readPublished(user.id, remote.id);
      const id = await registerQCUnit(user.id, trainset, product, latest);
      await refresh(user.id);
      await selectProject(user.id, localProjectId(latest.id));
      setUid(id);
      setAdding(false);
    } catch (e) {
      Alert.alert("Unit", errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function back() {
    if (busy) return;
    if (adding) setAdding(false);
    else if (sheet) setSid(null);
    else if (u) setUid(null);
    else setPid(null);
  }
  const legacy = projects.filter(
    (x) =>
      !x.archived &&
      !published.some((r) => localProjectId(r.id) === x.id) &&
      units.some((u) => u.project_id === x.id),
  );
  return (
    <Page
      onBack={pid ? back : undefined}
      header={
        <Header
          title={
            sheet
              ? "Test Checklist"
              : u
                ? "Form Subsystem"
                : remote?.name || p?.name || "Project"
          }
          sub={u && !sheet && !adding ? unitLabel(u) : undefined}
        />
      }
    >
      {!pid ? (
        <>
          <Action
            title="Muat project"
            secondary
            busy={catalogBusy}
            onPress={() => void syncPublished()}
          />
          {catalogError ? (
            <Text style={{ color: C.fail }}>{catalogError}</Text>
          ) : null}
          {!published.length &&
          catalogLoaded &&
          !catalogBusy &&
          !catalogError ? (
            <Card>
              <Text style={s.h2}>Belum ada project</Text>
              <Text style={s.caption}>Menunggu publikasi QE.</Text>
            </Card>
          ) : null}
          {published.map((r) => (
            <Card key={r.id}>
              <Text style={s.h2}>{r.name}</Text>
              <Text style={s.caption}>
                {r.phase} · {r.forms.length} subsystem · Rev. {r.revision}
              </Text>
              <Action
                title="Buka project"
                onPress={() => {
                  setPid(localProjectId(r.id));
                  if (
                    user &&
                    projects.some((x) => x.id === localProjectId(r.id))
                  )
                    void selectProject(user.id, localProjectId(r.id));
                }}
              />
            </Card>
          ))}
          {legacy.length ? <Text style={s.h2}>Rekaman unit lokal</Text> : null}
          {legacy.map((r) => (
            <Card key={r.id}>
              <Text style={s.h2}>{r.name}</Text>
              <Action
                title="Buka unit tersimpan"
                secondary
                onPress={() => {
                  setPid(r.id);
                  if (user) void selectProject(user.id, r.id);
                }}
              />
            </Card>
          ))}
        </>
      ) : adding ? (
        <UnitEditor
          busy={busy}
          cancel={() => setAdding(false)}
          save={(t, n) => void add(t, n)}
        />
      ) : sheet ? (
        <>
          <Card>
            <Text style={s.h2}>{sheet.title}</Text>
            <Text style={s.caption}>
              {sheet.document_no} · Rev. {sheet.revision} · Master{" "}
              {masterRevision(sheet.source_template)}
            </Text>
            <Action
              title="Buka Testing"
              onPress={() => router.push("/testing")}
            />
          </Card>
          {cases
            .filter((c) => c.sheet_id === sheet.id)
            .map((c) => (
              <Card key={c.id}>
                <Text style={s.caption}>
                  {displaySection(c.section)} · {c.code}
                </Text>
                <Text style={s.h2}>{displayItemText(c.name)}</Text>
                <Text style={s.text}>{displayItemText(c.criteria)}</Text>
              </Card>
            ))}
        </>
      ) : u ? (
        <>
          {sheets
            .filter((f) => f.unit_id === u.id)
            .map((f) => {
              const st = summarize(
                cases.filter((c) => c.sheet_id === f.id),
                results,
                pid,
              );
              return (
                <Card key={f.id}>
                  <Text style={s.h2}>{f.title}</Text>
                  <Text style={s.caption}>
                    {f.document_no} · Rev. {f.revision} · Master{" "}
                    {masterRevision(f.source_template)}
                  </Text>
                  <Badge text={inspectionStatus(st)} />
                  <Progress fraction={st.progress} />
                  <Action
                    title="Lihat checklist"
                    onPress={() => setSid(f.id)}
                  />
                </Card>
              );
            })}
        </>
      ) : (
        <>
          {remote ? (
            <Action
              title="Tambah unit"
              disabled={busy || !!catalogError}
              onPress={() => setAdding(true)}
            />
          ) : null}
          {units
            .filter((x) => x.project_id === pid)
            .map((x) => (
              <Card key={x.id}>
                <Text style={s.h2}>{unitLabel(x)}</Text>
                <Action
                  title="Buka unit"
                  onPress={() => {
                    if (user) void selectProject(user.id, pid);
                    setUid(x.id);
                  }}
                />
              </Card>
            ))}
          {remote && !units.some((x) => x.project_id === pid) ? (
            <Text style={s.caption}>Belum ada unit.</Text>
          ) : null}
          <Action title="Daftar project" secondary onPress={back} />
        </>
      )}
    </Page>
  );
}
