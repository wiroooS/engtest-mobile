// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.

import React, { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  Page,
  Header,
  Card,
  Action,
  Progress,
  Badge,
  C,
  s,
} from "@/components/ui";
import {
  useAppSelector,
  selectStats,
  syncPublished,
  syncQCProgress,
} from "@/store";
import { summarize, inspectionStatus } from "@/core/catalog";
import { unitLabel } from "@/core/sheets";
import { availableTrainsets, trainsetLabel } from "@/core/trainset";
import { buildUnitProgress, summarizePlannedTrainset } from "@/core/progress";
import { localProjectId } from "@/core/projectMaster";

const homeStyles = StyleSheet.create({
  projectCard: {
    backgroundColor: C.subtle,
    borderRadius: 12,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: C.line,
    borderLeftWidth: 4,
    borderLeftColor: C.brandRed,
  },
  statusCard: {
    flex: 1,
    padding: 12,
  },
  statusValue: {
    fontSize: 26,
    fontWeight: "800",
  },
  section: {
    marginTop: 4,
  },
  unitItem: {
    gap: 5,
  },
});

export default function Home() {
  const {
    user,
    projects,
    units,
    sheets,
    results,
    cases,
    active,
    published,
    catalogBusy,
    catalogLoaded,
    catalogError,
  } = useAppSelector((r) => r.engtest);
  const stats = useAppSelector(selectStats);

  useFocusEffect(
    useCallback(() => {
      void syncPublished();
      void syncQCProgress();
    }, [user?.id]),
  );

  const project = projects.find((p) => p.id === active && !p.archived);
  const ownUnits = units.filter((u) => u.project_id === project?.id);
  const ownSheets = sheets.filter((f) =>
    ownUnits.some((u) => u.id === f.unit_id),
  );
  const remote = published.find((x) => localProjectId(x.id) === project?.id);
  const groups = availableTrainsets(
    remote?.trainsets ?? [],
    ownUnits,
    project?.id ?? "",
  );
  const mandatoryCount =
    remote?.forms.reduce(
      (n, f) => n + f.items.filter((i) => !i.conditional).length,
      0,
    ) ?? 0;
  const localRecords = ownUnits.map((u) =>
    buildUnitProgress(
      {
        projects,
        units,
        sheets,
        cases,
        results,
        locked_sheets: [],
      },
      u,
      remote?.id ?? "",
      user?.id ?? "",
      user?.name ?? "",
    ),
  );
  const completed = stats.pass + stats.fail;
  const passRate = completed
    ? `${Math.round((stats.pass / completed) * 100)}%`
    : "—";

  return (
    <Page header={<Header title="Home" />}>
      {project ? (
        <>
          <View style={homeStyles.projectCard}>
            <Text
              style={{
                color: C.brandBlue,
                fontSize: 12,
                fontWeight: "700",
              }}
            >
              PROJECT AKTIF
            </Text>
            <Text style={{ color: C.ink, fontSize: 24, fontWeight: "800" }}>
              {project.name}
            </Text>
            <Text style={s.caption}>
              {project.phase} · {ownUnits.length} unit · {ownSheets.length} form
            </Text>
            <Progress fraction={stats.progress} />
            <Text style={{ color: C.brandBlue }}>
              {completed}/{stats.total} selesai ·{" "}
              {Math.round(stats.progress * 100)}%
            </Text>
            <Text style={s.caption}>Pass rate: {passRate}</Text>
          </View>

          <View style={s.row}>
            {[
              { n: stats.pass, label: "PASS", color: C.pass, tint: C.passTint },
              { n: stats.fail, label: "FAIL", color: C.fail, tint: C.failTint },
              {
                n: stats.pending,
                label: "PENDING",
                color: C.pending,
                tint: C.pendingTint,
              },
            ].map((item) => (
              <View
                key={item.label}
                style={[
                  s.card,
                  homeStyles.statusCard,
                  { backgroundColor: item.tint },
                ]}
              >
                <Text style={[homeStyles.statusValue, { color: item.color }]}>
                  {item.n}
                </Text>
                <Text style={s.caption}>{item.label}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <Card>
          <Text style={s.h2}>
            {catalogBusy || !catalogLoaded
              ? "Memuat project…"
              : catalogError
                ? "Project tidak dapat dimuat"
                : published.length
                  ? "Project tersedia"
                  : "Belum ada project"}
          </Text>
          {catalogError ? (
            <Text style={{ color: C.fail }}>{catalogError}</Text>
          ) : !published.length && catalogLoaded && !catalogBusy ? (
            <Text style={s.caption}>Menunggu publikasi QE.</Text>
          ) : null}
          {published.length ? (
            <Action
              title="Pilih project"
              onPress={() => router.push("/projects")}
            />
          ) : null}
          <Action
            title="Muat ulang"
            secondary
            busy={catalogBusy}
            onPress={() => void syncPublished()}
          />
        </Card>
      )}

      {project ? (
        <>
          {groups.length ? (
            <Text style={[s.h2, homeStyles.section]}>Progres per trainset</Text>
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
              <Card key={g.key}>
                <View style={s.between}>
                  <Text style={s.h2}>{trainsetLabel(g.number)}</Text>
                  <Text style={s.strong}>{Math.round(st.progress * 100)}%</Text>
                </View>
                <Progress fraction={st.progress} />
                <Text style={s.caption}>
                  {st.registered}/{st.units} unit dimulai · {st.pass + st.fail}/
                  {st.total} item · NOK {st.fail}
                </Text>
              </Card>
            );
          })}

          {ownUnits.length ? (
            <Text style={[s.h2, homeStyles.section]}>Progress per unit</Text>
          ) : null}

          {ownUnits.map((u) => (
            <Card key={u.id}>
              <Text style={s.h2}>{unitLabel(u)}</Text>

              {ownSheets
                .filter((f) => f.unit_id === u.id)
                .map((f) => {
                  const st = summarize(
                    cases.filter((c) => c.sheet_id === f.id),
                    results,
                    project.id,
                  );

                  return (
                    <View key={f.id} style={homeStyles.unitItem}>
                      <View style={s.between}>
                        <Text style={[s.strong, s.flex]}>{f.subsystem}</Text>
                        <Text style={s.caption}>
                          {st.pass + st.fail}/{st.total}
                        </Text>
                        <Badge text={inspectionStatus(st)} />
                      </View>
                      <Progress fraction={st.progress} />
                      <Text style={s.caption}>
                        {st.pass} OK · {st.fail} NOK · {st.pending} Pending
                      </Text>
                    </View>
                  );
                })}

              {!ownSheets.some((f) => f.unit_id === u.id) ? (
                <Text style={s.caption}>Belum ada form.</Text>
              ) : null}
            </Card>
          ))}

          <Action
            title="Buka Testing"
            disabled={!stats.total}
            onPress={() => router.push("/testing")}
          />
          <Action
            title="Pilih project / unit"
            secondary
            onPress={() => router.push("/projects")}
          />
        </>
      ) : null}
    </Page>
  );
}
