// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Page, Header, Card, Action, Progress, s, C } from "@/components/ui";
import { listPublished } from "@/data/projectMaster";
import { listProjectProgress } from "@/data/progress";
import {
  summarizePlannedTrainset,
  type RemoteUnitProgress,
} from "@/core/progress";
import {
  trainsetLabel,
  trainsetKey,
  unitKey,
  unitInventoryForTrainset,
} from "@/core/trainset";
import type { ProjectMaster } from "@/core/projectMaster";
import { useAppSelector, errorText } from "@/store";

export default function QEProgress() {
  const { account, role } = useAppSelector((r) => r.engtest);
  const [projects, setProjects] = useState<ProjectMaster[]>([]),
    [selected, setSelected] = useState<string | null>(null);
  const [records, setRecords] = useState<RemoteUnitProgress[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!account || role !== "QE") return;
    setBusy(true);
    setError("");
    try {
      const catalog = await listPublished(account.uid);
      const chosen =
        selected && catalog.some((p) => p.id === selected)
          ? selected
          : (catalog[0]?.id ?? null);
      setProjects(catalog);
      setSelected(chosen);
      setRecords(chosen ? await listProjectProgress(account.uid, chosen) : []);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }, [account?.uid, role, selected]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  const project = projects.find((p) => p.id === selected);
  const duplicateIds = new Set<string>();
  const keys = new Set<string>();
  for (const r of records) {
    const key =
      trainsetKey(r.trainset) +
      "/" +
      r.productNo.trim().toLocaleLowerCase("id");
    if (keys.has(key)) duplicateIds.add(key);
    keys.add(key);
  }
  return (
    <Page header={<Header title="Progress QC" />}>
      <Action
        title="Muat ulang progres"
        secondary
        busy={busy}
        onPress={() => void reload()}
      />
      {error ? (
        <Card>
          <Text style={{ color: C.fail }}>{error}</Text>
        </Card>
      ) : null}
      {projects.map((p) => (
        <Card key={p.id}>
          <Text style={s.strong}>{p.name}</Text>
          <Text style={s.caption}>
            {p.phase} · {p.trainsets.length} trainset · Rev. {p.revision}
          </Text>
          <Action
            title={p.id === selected ? "Project dipilih" : "Lihat progres"}
            secondary={p.id === selected}
            disabled={busy || p.id === selected}
            onPress={() => setSelected(p.id)}
          />
        </Card>
      ))}
      {!projects.length && !busy && !error ? (
        <Card>
          <Text style={s.caption}>Belum ada project yang dipublikasikan.</Text>
        </Card>
      ) : null}
      {project ? (
        <>
          <Text style={s.h2}>Progres {project.name}</Text>
          {project.trainsets.map((number) => {
            const aggregate = summarizePlannedTrainset(
              number,
              project.unitInventory,
              records,
              project.forms.reduce(
                (n, f) => n + f.items.filter((i) => !i.conditional).length,
                0,
              ),
              project.forms.length,
            );
            const units = records.filter(
              (r) => trainsetKey(r.trainset) === trainsetKey(number),
            );
            const planned = unitInventoryForTrainset(
              project.unitInventory,
              number,
            );
            return (
              <Card key={number}>
                <View style={s.between}>
                  <Text style={s.h2}>{trainsetLabel(number)}</Text>
                  <Text style={s.strong}>
                    {Math.round(aggregate.progress * 100)}%
                  </Text>
                </View>
                <Progress fraction={aggregate.progress} />
                <Text style={s.caption}>
                  {aggregate.registered}/{aggregate.units} unit dimulai ·{" "}
                  {aggregate.pass + aggregate.fail}/{aggregate.total} item · OK{" "}
                  {aggregate.pass} · NOK {aggregate.fail} · Pending{" "}
                  {aggregate.pending}
                </Text>
                <Text style={s.caption}>
                  Form final {aggregate.formsFinalized}/{aggregate.formsTotal}
                </Text>
                {!units.length ? (
                  <Text style={s.caption}>
                    QC belum mengirim progres trainset ini.
                  </Text>
                ) : null}
                {planned.map((productNo) => {
                  const matches = units.filter(
                    (u) =>
                      unitKey(u.trainset, u.productNo) ===
                      unitKey(number, productNo),
                  );
                  const record = [...matches].sort((a, b) =>
                    (b.updatedAt || "").localeCompare(a.updatedAt || ""),
                  )[0];
                  return (
                    <View
                      key={productNo}
                      style={{
                        gap: 4,
                        paddingVertical: 6,
                        borderTopWidth: 1,
                        borderTopColor: C.line,
                      }}
                    >
                      <Text style={s.strong}>
                        {productNo} · {record?.qcName || "Belum dimulai"}
                      </Text>
                      <Text style={s.caption}>
                        {record
                          ? `${record.pass + record.fail}/${record.total} item · ${record.formsFinalized}/${record.formsTotal} form final`
                          : "0% · Menunggu inspeksi QC"}
                      </Text>
                    </View>
                  );
                })}
                {units
                  .filter(
                    (u) =>
                      !planned.some(
                        (n) =>
                          unitKey(number, n) ===
                          unitKey(u.trainset, u.productNo),
                      ),
                  )
                  .map((u) => (
                    <View
                      key={u.unitId}
                      style={{
                        gap: 4,
                        paddingVertical: 6,
                        borderTopWidth: 1,
                        borderTopColor: C.line,
                      }}
                    >
                      <Text style={s.strong}>
                        {u.productNo} · {u.qcName}
                      </Text>
                      <Text style={s.caption}>
                        Rekaman lama · {u.pass + u.fail}/{u.total} item
                      </Text>
                    </View>
                  ))}
              </Card>
            );
          })}
          {duplicateIds.size ? (
            <Card>
              <Text style={{ color: C.fail }}>
                Terdapat nomor unit yang dilaporkan lebih dari satu akun QC.
                Periksa hasil sebelum membuat rekap gabungan.
              </Text>
            </Card>
          ) : null}
        </>
      ) : null}
    </Page>
  );
}
