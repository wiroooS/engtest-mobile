// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useCallback } from "react";
import { Text, View } from "react-native";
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
import { useAppSelector, selectStats, syncPublished } from "@/store";
import { summarize, inspectionStatus } from "@/core/catalog";
import { unitLabel } from "@/core/sheets";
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
    } = useAppSelector((r) => r.engtest),
    stats = useAppSelector(selectStats);
  useFocusEffect(
    useCallback(() => {
      void syncPublished();
    }, [user?.id]),
  );
  const project = projects.find((p) => p.id === active && !p.archived),
    ownUnits = units.filter((u) => u.project_id === project?.id),
    ownSheets = sheets.filter((f) => ownUnits.some((u) => u.id === f.unit_id));
  return (
    <Page header={<Header title="Home" />}>
      {project ? (
        <View
          style={{
            backgroundColor: C.subtle,
            borderRadius: 12,
            padding: 18,
            gap: 10,
            borderWidth: 1,
            borderColor: C.line,
            borderLeftWidth: 4,
            borderLeftColor: C.brandRed,
          }}
        >
          <Text style={{ color: C.brandBlue, fontSize: 12, fontWeight: "700" }}>
            PROJECT AKTIF
          </Text>
          <Text style={{ color: C.ink, fontSize: 24, fontWeight: "800" }}>
            {project.name}
          </Text>
          {project ? (
            <>
              <Text style={s.caption}>
                {project.phase} · {ownUnits.length} unit · {ownSheets.length}{" "}
                form
              </Text>
              <Progress fraction={stats.progress} />
              <Text style={{ color: C.brandBlue }}>
                {stats.pass + stats.fail}/{stats.total} selesai ·{" "}
                {Math.round(stats.progress * 100)}%
              </Text>
              <Text style={s.caption}>
                Pass rate:{" "}
                {stats.pass + stats.fail
                  ? Math.round((stats.pass / (stats.pass + stats.fail)) * 100) +
                    "%"
                  : "—"}
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
      {project ? (
        <View style={s.row}>
          {[
            { n: stats.pass, t: "PASS", color: C.pass },
            { n: stats.fail, t: "FAIL", color: C.fail },
            { n: stats.pending, t: "PENDING", color: C.pending },
          ].map((m) => (
            <View key={m.t} style={[s.card, { flex: 1, padding: 12 }]}>
              <Text style={{ color: m.color, fontSize: 26, fontWeight: "800" }}>
                {m.n}
              </Text>
              <Text style={s.caption}>{m.t}</Text>
            </View>
          ))}
        </View>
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
          {ownUnits.length ? <Text style={s.h2}>Progress per unit</Text> : null}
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
                    <View key={f.id} style={{ gap: 5 }}>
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
