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
  syncQCProgress,
} from "@/store";
import { readPublished } from "@/data/projectMaster";
import { localProjectId } from "@/core/projectMaster";
import { masterRevision } from "@/core/master";
import { registerQCUnit } from "@/data/database";
import { unitLabel } from "@/core/sheets";
import {
  availableTrainsets,
  trainsetKey,
  trainsetLabel,
  unitKey,
  unitInventoryForTrainset,
} from "@/core/trainset";
import { summarizePlannedTrainset, buildUnitProgress } from "@/core/progress";
import { summarize, inspectionStatus } from "@/core/catalog";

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
    progressSync,
    progressError,
  } = useAppSelector((r) => r.engtest);
  const [pid, setPid] = useState<string | null>(null),
    [trainset, setTrainset] = useState<string | null>(null),
    [uid, setUid] = useState<string | null>(null),
    [sid, setSid] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useFocusEffect(
    useCallback(() => {
      setPid(null);
      setTrainset(null);
      setUid(null);
      setSid(null);

      void syncPublished();
      void syncQCProgress();
    }, [user?.id]),
  );
  const remote = published.find((p) => localProjectId(p.id) === pid),
    p = projects.find((x) => x.id === pid && !x.archived);
  const groups = availableTrainsets(remote?.trainsets ?? [], units, pid || ""),
    selectedGroup = groups.find((g) => g.key === trainset);
  const plannedUnits = unitInventoryForTrainset(
    remote?.unitInventory ?? [],
    selectedGroup?.number || "",
  );
  const mandatoryCount =
    remote?.forms.reduce(
      (n, f) => n + f.items.filter((i) => !i.conditional).length,
      0,
    ) ?? 0;
  const localRecords = units
    .filter((x) => x.project_id === pid)
    .map((u) =>
      buildUnitProgress(
        { projects, units, sheets, cases, results, locked_sheets: [] },
        u,
        remote?.id || "",
        user?.id || "",
        user?.name || "",
      ),
    );
  const u = units.find((x) => x.id === uid && x.project_id === pid),
    sheet = sheets.find((x) => x.id === sid && x.unit_id === u?.id);
  const legacy = projects.filter(
    (x) =>
      !x.archived &&
      !published.some((r) => localProjectId(r.id) === x.id) &&
      units.some((u) => u.project_id === x.id),
  );

  function openProject(id: string) {
    setPid(id);
    setTrainset(null);
    setUid(null);
    setSid(null);
    if (user && projects.some((x) => x.id === id))
      void selectProject(user.id, id);
  }
  async function add(product: string) {
    if (
      !user ||
      !remote ||
      !selectedGroup ||
      !remote.trainsets.some((t) => trainsetKey(t) === selectedGroup.key) ||
      lock.current
    )
      return;
    lock.current = true;
    setBusy(true);
    try {
      const latest = await readPublished(user.id, remote.id);
      const id = await registerQCUnit(
        user.id,
        selectedGroup.number,
        product,
        latest,
      );
      await refresh(user.id);
      await selectProject(user.id, localProjectId(latest.id));
      setTrainset(trainsetKey(selectedGroup.number));
      setUid(id);
      void syncQCProgress();
    } catch (e) {
      Alert.alert("Unit", errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function back() {
    if (busy) return;

    if (sid !== null) {
      setSid(null);
    } else if (uid !== null) {
      setUid(null);
      setSid(null);
    } else if (trainset !== null) {
      setTrainset(null);
      setUid(null);
      setSid(null);
    } else {
      setPid(null);
      setTrainset(null);
      setUid(null);
      setSid(null);
    }
  }

  return (
    <Page
      onBack={pid ? back : undefined}
      header={
        <Header
          title={
            sheet
              ? "Test Checklist"
              : u
                ? "Pilih Subsystem"
                : trainset !== null
                  ? trainsetLabel(selectedGroup?.number || "")
                  : remote?.name || p?.name || "Project"
          }
          sub={u && !sheet ? unitLabel(u) : undefined}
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
                onPress={() => openProject(localProjectId(r.id))}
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
                onPress={() => openProject(r.id)}
              />
            </Card>
          ))}
        </>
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
              onPress={() =>
                router.push({
                  pathname: "/testing",
                  params: { unitId: u!.id, sheetId: sheet.id },
                })
              }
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
      ) : trainset !== null ? (
        <>
          {plannedUnits.map((number) => {
            const local = selectedGroup?.units.find(
              (x) =>
                unitKey(x.trainset, x.product_no) ===
                unitKey(selectedGroup?.number || "", number),
            );
            return (
              <Card key={number}>
                <Text style={s.h2}>{number}</Text>
                <Text style={s.caption}>
                  {local
                    ? "Inspeksi tersedia di perangkat"
                    : "Unit dari master QE · belum dimulai"}
                </Text>
                <Action
                  title="Pilih unit"
                  disabled={busy || (!local && !!catalogError)}
                  busy={busy && !local}
                  onPress={() => {
                    if (local) {
                      if (user) void selectProject(user.id, pid);
                      setUid(local.id);
                    } else void add(number);
                  }}
                />
              </Card>
            );
          })}
          {selectedGroup?.units
            .filter(
              (x) =>
                !plannedUnits.some(
                  (n) =>
                    unitKey(x.trainset, x.product_no) ===
                    unitKey(x.trainset, n),
                ),
            )
            .map((x) => (
              <Card key={x.id}>
                <Text style={s.h2}>{unitLabel(x)}</Text>
                <Text style={s.caption}>Rekaman lokal lama</Text>
                <Action
                  title="Buka unit"
                  onPress={() => {
                    if (user) void selectProject(user.id, pid);
                    setUid(x.id);
                  }}
                />
              </Card>
            ))}
          {!plannedUnits.length && !selectedGroup?.units.length ? (
            <Card>
              <Text style={s.caption}>
                Belum ada unit pada trainset ini. QE perlu menambahkan nomor
                unit dan memublikasikan revisi project.
              </Text>
            </Card>
          ) : null}
          <Action
            title="Daftar trainset"
            secondary
            onPress={() => {
              setTrainset(null);
              setUid(null);
              setSid(null);
            }}
          />
        </>
      ) : (
        <>
          {remote && progressSync === "error" ? (
            <Text style={{ color: C.fail }}>
              Ringkasan progres belum terkirim ke QE: {progressError}
            </Text>
          ) : null}
          {!groups.length ? (
            <Card>
              <Text style={s.h2}>Belum ada trainset</Text>
              <Text style={s.caption}>
                Menunggu QE menetapkan daftar trainset.
              </Text>
            </Card>
          ) : null}
          {groups.map((g) => {
            const st = summarizePlannedTrainset(
              g.number,
              remote?.unitInventory ?? [],
              localRecords,
              mandatoryCount,
              remote?.forms.length ?? 0,
            );
            return (
              <Card key={g.key || "legacy"}>
                <Text style={s.h2}>{trainsetLabel(g.number)}</Text>
                <Text style={s.caption}>
                  {st.registered}/{st.units} unit dimulai ·{" "}
                  {Math.round(st.progress * 100)}% selesai
                </Text>
                <Action
                  title="Pilih trainset"
                  onPress={() => setTrainset(g.key)}
                />
              </Card>
            );
          })}
          <Action
            title="Daftar project"
            secondary
            onPress={() => {
              setPid(null);
              setTrainset(null);
              setUid(null);
              setSid(null);
            }}
          />
        </>
      )}
    </Page>
  );
}
