// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import { masterRevision } from "@/core/master";
import {
  displaySection,
  displayInstruction,
  displayItemText,
  attemptLabel,
} from "@/core/presentation";
import React, { useState, useEffect, useRef } from "react";
import { Alert, Image, Text, View, BackHandler } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Page,
  Header,
  Card,
  Field,
  Action,
  Badge,
  Choices,
  C,
  s,
} from "@/components/ui";
import {
  useAppSelector,
  selectLatest,
  errorText,
  refresh,
  syncQCProgress,
} from "@/store";
import { readPublished } from "@/data/projectMaster";
import { registerQCUnit, saveResult } from "@/data/database";
import {
  unitKey,
  trainsetKey,
  unitInventoryForTrainset,
} from "@/core/trainset";
import { evaluate, summarize, inspectionStatus } from "@/core/catalog";
import {
  unitLabel,
  expectedLabel,
  sourceTemplate,
  observationText,
} from "@/core/sheets";
import { availableTrainsets, trainsetLabel } from "@/core/trainset";
import { localProjectId } from "@/core/projectMaster";
import { photoUri, validatePhoto } from "@/core/evidence";

export default function Testing() {
  const {
      user,
      projects,
      units,
      sheets,
      cases,
      results,
      active,
      locked_sheets,
      published,
    } = useAppSelector((r) => r.engtest),
    latest = useAppSelector(selectLatest);
  const [trainset, setTrainset] = useState<string | null>(null),
    [uid, setUid] = useState<string | null>(null),
    [sid, setSid] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null),
    [actual, setActual] = useState(""),
    [note, setNote] = useState(""),
    [ncr, setNcr] = useState(""),
    [observed, setObserved] = useState(""),
    [versionValues, setVersionValues] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [picking, setPicking] = useState(false);
  const lock = useRef(false),
    context = useRef(""),
    openedRoute = useRef("");
  const { unitId: routeUnitId, sheetId: routeSheetId } = useLocalSearchParams<{
    unitId?: string;
    sheetId?: string;
  }>();
  context.current = active + "|" + uid + "|" + sid + "|" + selected;
  useEffect(() => {
    setTrainset(null);
    setUid(null);
    setSid(null);
    reset();
  }, [active]);
  const p = projects.find((p) => p.id === active && !p.archived),
    u = units.find((x) => x.id === uid && x.project_id === p?.id),
    sheet = sheets.find((x) => x.id === sid && x.unit_id === u?.id);
  const projectUnits = units.filter((x) => x.project_id === p?.id),
    remote = published.find((x) => localProjectId(x.id) === p?.id),
    trainsets = availableTrainsets(
      remote?.trainsets ?? [],
      projectUnits,
      p?.id || "",
    ),
    selectedTrainset = trainsets.find((g) => g.key === trainset);
  const plannedUnits = unitInventoryForTrainset(
    remote?.unitInventory ?? [],
    selectedTrainset?.number || "",
  );
  useEffect(() => {
    if (!active || !routeUnitId || !routeSheetId) return;
    const routeKey = active + "|" + routeUnitId + "|" + routeSheetId;
    if (openedRoute.current === routeKey) return;
    const routeUnit = units.find(
      (x) => x.id === routeUnitId && x.project_id === active,
    );
    const routeSheet = sheets.find(
      (x) => x.id === routeSheetId && x.unit_id === routeUnit?.id,
    );
    if (!routeUnit || !routeSheet) return;
    openedRoute.current = routeKey;
    setTrainset(trainsetKey(routeUnit.trainset));
    setUid(routeUnit.id);
    setSid(routeSheet.id);
    reset();
  }, [active, routeUnitId, routeSheetId, units, sheets]);
  const items = cases.filter((c) => c.sheet_id === sheet?.id),
    c = items.find((c) => c.id === selected),
    status = c ? evaluate(c, actual) : null;
  const finalized = !!sheet && locked_sheets.includes(sheet.id);
  const blocked = busy || picking || finalized;
  const [filter, setFilter] = useState("Semua");
  function back() {
    if (lock.current) return;
    if (selected) {
      if (
        actual ||
        note ||
        photo ||
        observed ||
        ncr ||
        Object.values(versionValues).some(Boolean)
      ) {
        Alert.alert(
          "Batalkan input?",
          "Hasil yang belum disimpan akan hilang.",
          [
            { text: "Lanjut mengisi", style: "cancel" },
            { text: "Batalkan", onPress: reset },
          ],
        );
      } else reset();
    } else if (sid) {
      setSid(null);
      setFilter("Semua");
    } else if (uid) setUid(null);
    else if (trainset !== null) setTrainset(null);
  }
  useFocusEffect(
    React.useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!uid && trainset === null) return false;
        back();
        return true;
      });
      return () => sub.remove();
    }, [
      uid,
      trainset,
      sid,
      selected,
      actual,
      note,
      photo,
      observed,
      ncr,
      versionValues,
    ]),
  );
  const visibleItems = items.filter(
    (i) =>
      filter === "Semua" ||
      (filter === "Belum diuji"
        ? !latest[i.id]
        : latest[i.id]?.status === (filter === "NOK" ? "FAIL" : "PASS")),
  );
  const hasFinding = results.some(
    (r) =>
      r.status === "FAIL" &&
      items.some((i) => i.id === r.case_id && !i.source?.conditional),
  );

  async function pick(camera: boolean) {
    if (lock.current) return;
    lock.current = true;
    setPicking(true);
    const draft = context.current;
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            "Kamera",
            "Izinkan akses kamera melalui pengaturan perangkat atau gunakan galeri.",
          );
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        base64: true,
        quality: 0.45,
        allowsEditing: false,
        exif: false,
        allowsMultipleSelection: false,
      };
      const result = await (camera
        ? ImagePicker.launchCameraAsync(options)
        : ImagePicker.launchImageLibraryAsync(options));
      if (result.canceled || context.current !== draft) return;
      const image = result.assets[0]?.base64;
      if (!image) throw new Error("Foto tidak tersedia.");
      validatePhoto(image);
      setPhoto(image);
    } catch (e) {
      Alert.alert("Foto bukti", errorText(e));
    } finally {
      lock.current = false;
      setPicking(false);
    }
  }
  function reset() {
    setSelected(null);
    setActual("");
    setNote("");
    setNcr("");
    setObserved("");
    setVersionValues({});
    setPhoto(null);
  }
  async function chooseUnit(number: string) {
    if (!p || !remote || !user || !selectedTrainset || lock.current) return;
    const existing = selectedTrainset.units.find(
      (x) =>
        unitKey(x.trainset, x.product_no) ===
        unitKey(selectedTrainset.number, number),
    );
    if (existing) {
      setUid(existing.id);
      return;
    }
    if (
      !remote.unitInventory.some(
        (x) =>
          unitKey(x.trainset, x.productNo) ===
          unitKey(selectedTrainset.number, number),
      )
    ) {
      Alert.alert(
        "Unit",
        "Nomor unit tidak tersedia pada master QE. Muat ulang Project.",
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const latestMaster = await readPublished(user.id, remote.id);
      const id = await registerQCUnit(
        user.id,
        selectedTrainset.number,
        number,
        latestMaster,
      );
      await refresh(user.id);
      setUid(id);
      void syncQCProgress();
    } catch (e) {
      Alert.alert("Unit", errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function save() {
    if (!p || !c || !user || !status || lock.current || finalized) return;
    lock.current = true;
    setBusy(true);
    let committed = false;
    try {
      await saveResult(
        user.id,
        p.id,
        c.id,
        actual,
        note,
        photo,
        ncr,
        observationText(c, versionValues, observed),
      );
      committed = true;
      reset();
      await refresh(user.id);
      void syncQCProgress();
      Alert.alert(
        "Tersimpan",
        "Hasil " +
          status +
          (photo ? " dan foto bukti" : "") +
          " disimpan pada perangkat.",
      );
    } catch (e) {
      Alert.alert(
        "Testing",
        committed
          ? "Hasil sudah disimpan. Buka kembali aplikasi untuk memperbarui tampilan."
          : errorText(e),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Page
      onBack={uid || trainset !== null ? back : undefined}
      footer={
        c ? (
          <View style={{ gap: 6 }}>
            <Action
              title="Simpan hasil"
              icon="save"
              disabled={
                !status ||
                picking ||
                finalized ||
                (status === "FAIL" && !note.trim()) ||
                !!c.source?.fields?.some((f) => !versionValues[f]?.trim())
              }
              busy={busy}
              onPress={() => void save()}
            />
          </View>
        ) : undefined
      }
      header={
        <Header
          title={
            c
              ? "Hasil Pengujian"
              : sheet
                ? "Checklist Pengujian"
                : u
                  ? "Pilih Subsystem"
                  : trainset !== null
                    ? "Pilih Unit"
                    : "Pilih Trainset"
          }
          sub={u && !sheet ? unitLabel(u) : undefined}
        />
      }
    >
      {p && !u ? (
        <Text style={s.caption}>Gunakan HP sesuai izin REKA.</Text>
      ) : null}

      {!p ? (
        <Card>
          <Text style={s.caption}>Tidak ada project aktif.</Text>
          <Action
            title="Buka Project"
            onPress={() => router.push("/projects")}
          />
        </Card>
      ) : !u ? (
        <>
          {trainset === null ? (
            trainsets.map((g) => (
              <Card key={g.key || "legacy"}>
                <Text style={s.h2}>{trainsetLabel(g.number)}</Text>
                <Text style={s.caption}>{g.units.length} unit terdaftar</Text>
                <Action
                  title="Pilih trainset"
                  secondary
                  onPress={() => setTrainset(g.key)}
                />
              </Card>
            ))
          ) : (
            <>
              <Card>
                <Text style={s.h2}>
                  {trainsetLabel(selectedTrainset?.number || "")}
                </Text>
                <Action
                  title="Daftar trainset"
                  secondary
                  onPress={() => setTrainset(null)}
                />
              </Card>
              {plannedUnits.map((number) => {
                const local = selectedTrainset?.units.find(
                  (x) =>
                    unitKey(x.trainset, x.product_no) ===
                    unitKey(selectedTrainset?.number || "", number),
                );
                return (
                  <Card key={number}>
                    <Text style={s.h2}>{number}</Text>
                    <Text style={s.caption}>
                      {local
                        ? `${sheets.filter((f) => f.unit_id === local.id).length} form subsystem`
                        : "Unit tersedia di QE, belum dimulai"}
                    </Text>
                    <Action
                      title="Pilih unit"
                      secondary
                      disabled={busy}
                      busy={busy && !local}
                      onPress={() => void chooseUnit(number)}
                    />
                  </Card>
                );
              })}
              {selectedTrainset?.units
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
                      title="Pilih unit"
                      secondary
                      onPress={() => setUid(x.id)}
                    />
                  </Card>
                ))}
            </>
          )}
          {!projectUnits.length ? (
            <Card>
              <Text style={s.caption}>Belum ada unit.</Text>
              <Action
                title="Buka Project"
                onPress={() => router.push("/projects")}
              />
            </Card>
          ) : null}
        </>
      ) : !sheet ? (
        <>
          {sheets
            .filter((f) => f.unit_id === u.id)
            .map((f) => {
              const st = summarize(
                cases.filter((c) => c.sheet_id === f.id),
                results,
                p.id,
              );
              return (
                <Card key={f.id}>
                  <Text style={s.caption}>
                    {f.document_no} · Rev. {f.revision}
                  </Text>
                  <View style={s.between}>
                    <Text style={[s.h2, s.flex]}>{f.title}</Text>
                    <Badge text={inspectionStatus(st)} />
                  </View>
                  <Text style={s.caption}>
                    {st.pass + st.fail}/{st.total} item diperiksa
                  </Text>
                  <Action
                    title="Buka checklist"
                    secondary
                    onPress={() => {
                      setFilter("Semua");
                      setSid(f.id);
                    }}
                  />
                </Card>
              );
            })}
          {!sheets.some((f) => f.unit_id === u.id) ? (
            <Card>
              <Text style={s.caption}>Belum ada form.</Text>
              <Action
                title="Buka Project"
                onPress={() => router.push("/projects")}
              />
            </Card>
          ) : null}
        </>
      ) : c ? (
        <Card>
          <Text style={s.caption}>
            {unitLabel(u)} · {sheet.document_no} Rev. {sheet.revision} · Master{" "}
            {masterRevision(sheet.source_template)}
          </Text>
          <Text style={s.caption}>
            {displaySection(c.section)} · No. {c.code} ·{" "}
            {attemptLabel((latest[c.id]?.attempt_no || 0) + 1)}
          </Text>
          <Text style={s.h2}>{displayItemText(c.name)}</Text>
          {displayInstruction(c.instruction) ? (
            <Text style={s.text}>{displayInstruction(c.instruction)}</Text>
          ) : null}
          {c.marking ? (
            <Text style={s.caption}>Marking: {c.marking}</Text>
          ) : null}
          {c.location ? (
            <Text style={s.caption}>Lokasi: {c.location}</Text>
          ) : null}
          <View
            style={{
              backgroundColor: C.blueTint,
              borderRadius: 8,
              padding: 13,
              gap: 4,
            }}
          >
            <Text style={s.strong}>Acceptance criteria</Text>
            <Text
              style={{ color: C.brandBlue, fontSize: 19, fontWeight: "700" }}
            >
              {displayItemText(c.criteria)}
            </Text>
            <Text style={s.strong}>Expected: {expectedLabel(c)}</Text>
          </View>
          {c.source?.fields?.length ? (
            c.source.fields.map((f) => (
              <View key={f} style={{ gap: 5 }}>
                <Text style={s.strong}>{f}</Text>
                <Field
                  accessibilityLabel={f}
                  value={versionValues[f] || ""}
                  onChangeText={(v) =>
                    setVersionValues((d) => ({ ...d, [f]: v }))
                  }
                  maxLength={160}
                  editable={!blocked}
                />
              </View>
            ))
          ) : c.source ? (
            <>
              <Text style={s.strong}>Pengukuran / observasi (opsional)</Text>
              <Field
                accessibilityLabel="Pengukuran atau observasi"
                value={observed}
                onChangeText={setObserved}
                multiline
                maxLength={1000}
                editable={!blocked}
              />
            </>
          ) : null}
          <Text style={s.strong}>
            Hasil inspeksi {c.kind === "number" ? "(" + c.unit + ")" : ""}
          </Text>
          {c.kind !== "choice" ? (
            <Field
              accessibilityLabel="Hasil inspeksi"
              value={actual}
              onChangeText={setActual}
              keyboardType={c.kind === "number" ? "decimal-pad" : "default"}
              maxLength={80}
              editable={!blocked}
            />
          ) : (
            <Choices
              values={c.options}
              value={actual}
              onChange={(v) => {
                if (!blocked) setActual(v);
              }}
            />
          )}
          <View
            style={{
              backgroundColor:
                status === "PASS"
                  ? C.passTint
                  : status === "FAIL"
                    ? C.failTint
                    : C.pendingTint,
              padding: 15,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text
              style={{
                fontSize: 23,
                fontWeight: "800",
                color:
                  status === "PASS"
                    ? C.pass
                    : status === "FAIL"
                      ? C.fail
                      : C.pending,
              }}
            >
              {status === "PASS"
                ? "OK / PASS"
                : status === "FAIL"
                  ? "NOK / FAIL"
                  : "PENDING"}
            </Text>
          </View>
          <Text style={s.strong}>
            Keterangan {status === "FAIL" ? "(wajib untuk NOK)" : ""}
          </Text>
          <Field
            accessibilityLabel="Keterangan hasil"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={1000}
            editable={!blocked}
          />
          {status === "FAIL" ? (
            <>
              <Text style={s.strong}>Referensi NCR (opsional)</Text>
              <Field
                accessibilityLabel="Referensi NCR"
                value={ncr}
                onChangeText={setNcr}
                maxLength={120}
                editable={!blocked}
              />
            </>
          ) : null}
          <View style={s.divider} />
          <View style={s.between}>
            <Text style={s.strong}>Foto bukti</Text>
            <Text style={s.caption}>
              {photo ? "1 / 1" : "0 / 1"} · Opsional
            </Text>
          </View>
          {photo ? (
            <Image
              source={{ uri: photoUri(photo) }}
              accessibilityLabel="Preview foto pengujian"
              resizeMode="contain"
              style={{
                width: "100%",
                height: 200,
                backgroundColor: C.subtle,
                borderRadius: 8,
              }}
            />
          ) : null}
          <View style={s.row}>
            <View style={s.flex}>
              <Action
                title="Ambil foto"
                icon="camera"
                secondary
                disabled={blocked}
                onPress={() =>
                  Alert.alert(
                    "Izin dokumentasi",
                    "Pastikan penggunaan HP dan kamera diizinkan di tempat dan waktu ini.",
                    [
                      { text: "Batal", style: "cancel" },
                      { text: "Diizinkan", onPress: () => void pick(true) },
                    ],
                  )
                }
              />
            </View>
            <View style={s.flex}>
              <Action
                title="Pilih galeri"
                icon="gallery"
                secondary
                disabled={blocked}
                onPress={() => void pick(false)}
              />
            </View>
          </View>
          {photo ? (
            <Action
              title="Hapus foto"
              icon="trash"
              secondary
              disabled={blocked}
              onPress={() => setPhoto(null)}
            />
          ) : null}
          {picking ? <Text style={s.caption}>Menyiapkan foto…</Text> : null}
        </Card>
      ) : (
        <>
          <Card>
            <Text style={s.h2}>{sheet.title}</Text>
            {finalized ? (
              <Text style={s.caption}>
                Form final · Amendemen melalui Report
              </Text>
            ) : null}
            <Text style={s.caption}>
              {unitLabel(u)} · {sheet.document_no} · Rev. {sheet.revision} ·
              Master {masterRevision(sheet.source_template)}
            </Text>
            {sheet.reference ? (
              <Text style={s.text}>Referensi: {sheet.reference}</Text>
            ) : null}
            {sheet.tools ? (
              <Text style={s.text}>Alat: {sheet.tools}</Text>
            ) : null}
            {sheet.conditions ? (
              <Text style={s.text}>Kondisi: {sheet.conditions}</Text>
            ) : null}
            {["curve", "software"].includes(
              sourceTemplate(sheet.source_template)?.id || "",
            ) ? (
              <Text style={s.caption}>Gunakan HP sesuai izin REKA.</Text>
            ) : null}
          </Card>
          <Choices
            values={["Semua", "Belum diuji", "NOK", "OK"]}
            value={filter}
            onChange={setFilter}
          />
          {!visibleItems.length && items.length > 0 ? (
            <Text style={s.caption}>Tidak ada item sesuai filter.</Text>
          ) : null}
          {[...new Set(visibleItems.map((c) => c.section))].map((section) => (
            <React.Fragment key={section}>
              <Text style={s.h2}>{displaySection(section)}</Text>
              {visibleItems
                .filter((c) => c.section === section)
                .map((item) => (
                  <Card key={item.id}>
                    <View style={s.between}>
                      <View style={s.flex}>
                        <Text style={s.caption}>
                          No. {item.code}
                          {item.source?.conditional ? " · Kondisional" : ""}
                        </Text>
                        <Text style={s.h2}>{displayItemText(item.name)}</Text>
                      </View>
                      <Badge text={latest[item.id]?.status || "PENDING"} />
                    </View>
                    <Text style={s.text}>{displayItemText(item.criteria)}</Text>
                    <Action
                      title={
                        latest[item.id]
                          ? "Retest · " +
                            attemptLabel((latest[item.id].attempt_no || 0) + 1)
                          : "Catat hasil"
                      }
                      secondary={!!latest[item.id]}
                      disabled={
                        blocked || (!!item.source?.conditional && !hasFinding)
                      }
                      onPress={() => {
                        reset();
                        setSelected(item.id);
                      }}
                    />
                  </Card>
                ))}
            </React.Fragment>
          ))}
          {!items.length ? (
            <Card>
              <Text style={s.caption}>Checklist kosong.</Text>
              <Action
                title="Buka Project"
                onPress={() => router.push("/projects")}
              />
            </Card>
          ) : null}
        </>
      )}
    </Page>
  );
}
