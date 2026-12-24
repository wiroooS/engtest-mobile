// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import React, { useCallback, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Page,
  Header,
  Card,
  Action,
  Field,
  Choices,
  s,
  C,
} from "@/components/ui";
import {
  PHASES,
  importForm,
  validateProject,
  type ProjectMaster,
  type MasterForm,
} from "@/core/projectMaster";
import { MASTER_IDS, type MasterId, type MasterItem } from "@/core/master";
import { TEMPLATES } from "@/core/sheets";
import {
  listDrafts,
  listPublished,
  publishDraft,
  saveDraft,
} from "@/data/projectMaster";
import { useAppSelector, errorText } from "@/store";

const newProject = (): ProjectMaster => ({
  id: "project-" + randomUUID(),
  name: "",
  phase: "FAT",
  revision: 0,
  forms: [],
});
const newForm = (): MasterForm => ({
  id: "form-" + randomUUID(),
  subsystem: "",
  title: "",
  document_no: "",
  revision: 0,
  templateId: "",
  items: [],
});
const newItem = (): MasterItem => ({
  id: "item-" + randomUUID(),
  section: "Fungsi",
  code: "",
  name: "",
  criteria: "",
  instruction: "",
  marking: "",
  location: "",
  conditional: false,
});
export default function MasterScreen() {
  const { account, role } = useAppSelector((r) => r.engtest);
  const [drafts, setDrafts] = useState<ProjectMaster[]>([]),
    [published, setPublished] = useState<ProjectMaster[]>([]);
  const [project, setProject] = useState<ProjectMaster | null>(null),
    [dirty, setDirty] = useState(false),
    [form, setForm] = useState<MasterForm | null>(null),
    [item, setItem] = useState<MasterItem | null>(null);
  const [importing, setImporting] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function operate(task: () => Promise<void>) {
    if (lock.current || role !== "QE" || !account) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(errorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function reload() {
    if (!account) return;
    await operate(async () => {
      const [d, p] = await Promise.all([
        listDrafts(account.uid),
        listPublished(account.uid),
      ]);
      setDrafts(d);
      setPublished(p);
    });
  }
  useFocusEffect(
    useCallback(() => {
      if (!project) void reload();
    }, [account?.uid, !!project]),
  );
  function change(next: ProjectMaster) {
    setProject(next);
    setDirty(true);
  }
  function leave() {
    if (lock.current) return;
    if (item) {
      setItem(null);
      return;
    }
    if (form) {
      setForm(null);
      return;
    }
    if (importing) {
      setImporting(false);
      return;
    }
    if (project) {
      const close = () => {
        setProject(null);
        setDirty(false);
        setError("");
      };
      if (dirty)
        Alert.alert(
          "Tinggalkan draf?",
          "Perubahan yang belum disimpan akan hilang.",
          [
            { text: "Batal", style: "cancel" },
            { text: "Tinggalkan", onPress: close },
          ],
        );
      else close();
    }
  }
  function applyForm(f: MasterForm) {
    if (!project) return;
    const next = {
      ...project,
      forms: project.forms.some((x) => x.id === f.id)
        ? project.forms.map((x) => (x.id === f.id ? f : x))
        : [...project.forms, f],
    };
    try {
      validateProject({ ...next, name: next.name || "Draf" });
      change(next);
      setForm(null);
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  function applyItem(i: MasterItem) {
    if (!form || !project) return;
    const next = {
      ...form,
      items: form.items.some((x) => x.id === i.id)
        ? form.items.map((x) => (x.id === i.id ? i : x))
        : [...form.items, i],
    };
    try {
      validateProject({
        ...project,
        name: project.name || "Draf",
        forms: [
          {
            ...next,
            subsystem: next.subsystem || "Draf",
            title: next.title || "Draf",
            document_no: next.document_no || "DRAF",
          },
        ],
      });
      setForm(next);
      setItem(null);
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function save() {
    if (!project || !account) return;
    await operate(async () => {
      const saved = await saveDraft(account.uid, project);
      setProject(saved);
      setDirty(false);
      setDrafts((old) => [...old.filter((p) => p.id !== saved.id), saved]);
    });
  }
  async function publish() {
    if (!project || !account || dirty) return;
    await operate(async () => {
      const p = await publishDraft(account.uid, project.id, project.revision);
      setPublished((old) => [...old.filter((x) => x.id !== p.id), p]);
      Alert.alert("Project terbit", "QC dapat memuat project ini.");
    });
  }
  const status = published.find((p) => p.id === project?.id)?.revision ?? 0;
  return (
    <Page
      header={
        <Header
          title={
            item
              ? "Test Item"
              : form
                ? "Subsystem"
                : project
                  ? "Master Project"
                  : "Project QE"
          }
        />
      }
      onBack={project ? leave : undefined}
    >
      {error ? (
        <Card>
          <Text style={{ color: C.fail }}>{error}</Text>
        </Card>
      ) : null}
      {!project ? (
        <>
          <Action
            title="Tambah project"
            disabled={busy}
            onPress={() => {
              setProject(newProject());
              setDirty(true);
            }}
          />
          <Action
            title="Muat ulang"
            secondary
            busy={busy}
            onPress={() => void reload()}
          />
          {!drafts.length && !busy && !error ? (
            <Card>
              <Text style={s.caption}>Belum ada project.</Text>
            </Card>
          ) : null}
          {drafts.map((p) => (
            <Card key={p.id}>
              <Text style={s.h2}>{p.name}</Text>
              <Text style={s.caption}>
                {p.phase} · {p.forms.length} subsystem ·{" "}
                {published.some((x) => x.id === p.id)
                  ? "Terbit rev. " +
                    published.find((x) => x.id === p.id)?.revision
                  : "Draf"}
              </Text>
              <Action
                title="Buka project"
                secondary
                disabled={busy}
                onPress={() => {
                  setProject(p);
                  setDirty(false);
                }}
              />
            </Card>
          ))}
        </>
      ) : item ? (
        <Card>
          {(
            [
              "section",
              "code",
              "name",
              "criteria",
              "instruction",
              "marking",
              "location",
            ] as const
          ).map((k) => (
            <View key={k} style={{ gap: 5 }}>
              <Text style={s.strong}>
                {
                  {
                    section: "Kelompok",
                    code: "No. item",
                    name: "Test item",
                    criteria: "Acceptance criteria",
                    instruction: "Instruksi (opsional)",
                    marking: "Marking (opsional)",
                    location: "Lokasi (opsional)",
                  }[k]
                }
              </Text>
              <Field
                value={item[k]}
                onChangeText={(v) => setItem({ ...item, [k]: v })}
                multiline={["criteria", "instruction"].includes(k)}
                maxLength={
                  {
                    section: 80,
                    code: 80,
                    name: 180,
                    criteria: 1200,
                    instruction: 1200,
                    marking: 160,
                    location: 160,
                  }[k]
                }
              />
            </View>
          ))}
          <Choices
            values={["Wajib", "Kondisional"]}
            value={item.conditional ? "Kondisional" : "Wajib"}
            onChange={(v) =>
              setItem({ ...item, conditional: v === "Kondisional" })
            }
          />
          <Action
            title="Simpan item"
            disabled={
              !item.section.trim() ||
              !item.code.trim() ||
              !item.name.trim() ||
              !item.criteria.trim()
            }
            onPress={() => applyItem(item)}
          />
          <Action title="Batal" secondary onPress={leave} />
        </Card>
      ) : form ? (
        <>
          <Card>
            <Text style={s.strong}>Subsystem</Text>
            <Field
              value={form.subsystem}
              onChangeText={(v) => setForm({ ...form, subsystem: v })}
              maxLength={80}
            />
            <Text style={s.strong}>Judul form</Text>
            <Field
              value={form.title}
              onChangeText={(v) => setForm({ ...form, title: v })}
              maxLength={180}
            />
            <Text style={s.strong}>No. dokumen</Text>
            <Field
              value={form.document_no}
              onChangeText={(v) => setForm({ ...form, document_no: v })}
              maxLength={80}
            />
            <Text style={s.strong}>Revisi dokumen</Text>
            <Field
              value={String(form.revision)}
              keyboardType="number-pad"
              onChangeText={(v) => {
                if (/^\d{0,4}$/.test(v))
                  setForm({ ...form, revision: Number(v) });
              }}
            />
            <Action
              title="Tambah test item"
              onPress={() => setItem(newItem())}
            />
            <Action
              title="Simpan subsystem"
              secondary
              disabled={
                !form.subsystem.trim() ||
                !form.title.trim() ||
                !form.document_no.trim()
              }
              onPress={() => applyForm(form)}
            />
            <Action title="Batal" secondary onPress={leave} />
          </Card>
          {form.items.map((i) => (
            <Card key={i.id}>
              <Text style={s.caption}>
                {i.section} · {i.code}
              </Text>
              <Text style={s.strong}>{i.name}</Text>
              <Text style={s.text}>{i.criteria}</Text>
              <View style={s.row}>
                <View style={s.flex}>
                  <Action
                    title="Edit"
                    secondary
                    onPress={() => setItem({ ...i })}
                  />
                </View>
                <View style={s.flex}>
                  <Action
                    title="Hapus"
                    secondary
                    onPress={() =>
                      Alert.alert("Hapus item?", i.name, [
                        { text: "Batal", style: "cancel" },
                        {
                          text: "Hapus",
                          style: "destructive",
                          onPress: () =>
                            setForm({
                              ...form,
                              items: form.items.filter((x) => x.id !== i.id),
                            }),
                        },
                      ])
                    }
                  />
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : importing ? (
        <>
          <Action title="Batal" secondary onPress={leave} />
          {TEMPLATES.filter((t) => MASTER_IDS.includes(t.id as MasterId)).map(
            (t) => (
              <Card key={t.id}>
                <Text style={s.strong}>{t.subsystem}</Text>
                <Text style={s.caption}>{t.document_no}</Text>
                <Action
                  title="Impor subsystem"
                  secondary
                  onPress={() => {
                    const f = importForm(
                      t.id as MasterId,
                      "form-" + randomUUID(),
                    );
                    setImporting(false);
                    setForm(f);
                  }}
                />
              </Card>
            ),
          )}
        </>
      ) : (
        <>
          <Card>
            <Text style={s.strong}>Nama project</Text>
            <Field
              value={project.name}
              maxLength={120}
              editable={!busy}
              onChangeText={(v) => change({ ...project, name: v })}
            />
            <Text style={s.strong}>Tahap pengujian</Text>
            <Choices
              values={PHASES}
              value={project.phase}
              onChange={(v) => {
                if (!busy) change({ ...project, phase: v });
              }}
            />
            <Text style={s.caption}>
              Draf rev. {project.revision} ·{" "}
              {status ? "Terbit rev. " + status : "Belum terbit"}
            </Text>
            <Action
              title="Tambah subsystem"
              disabled={busy}
              onPress={() => setForm(newForm())}
            />
            <Action
              title="Impor template MYC"
              secondary
              disabled={busy}
              onPress={() => setImporting(true)}
            />
            <Action
              title="Simpan draf"
              secondary
              busy={busy}
              disabled={!dirty || !project.name.trim()}
              onPress={() => void save()}
            />
            <Action
              title="Publikasikan"
              disabled={
                busy ||
                dirty ||
                !project.revision ||
                project.revision <= status ||
                !project.forms.length ||
                project.forms.some((f) => !f.items.some((i) => !i.conditional))
              }
              onPress={() =>
                Alert.alert(
                  "Publikasikan project?",
                  "QC dapat menggunakan revisi ini untuk unit baru.",
                  [
                    { text: "Batal", style: "cancel" },
                    { text: "Publikasikan", onPress: () => void publish() },
                  ],
                )
              }
            />
            <Action
              title="Daftar project"
              secondary
              disabled={busy}
              onPress={leave}
            />
          </Card>
          {project.forms.map((f) => (
            <Card key={f.id}>
              <Text style={s.h2}>{f.subsystem}</Text>
              <Text style={s.caption}>
                {f.document_no} · {f.items.length} item
              </Text>
              <Action
                title="Edit subsystem"
                secondary
                disabled={busy}
                onPress={() => setForm({ ...f, items: [...f.items] })}
              />
              <Action
                title="Hapus subsystem"
                secondary
                disabled={busy}
                onPress={() =>
                  Alert.alert("Hapus subsystem?", f.subsystem, [
                    { text: "Batal", style: "cancel" },
                    {
                      text: "Hapus",
                      style: "destructive",
                      onPress: () =>
                        change({
                          ...project,
                          forms: project.forms.filter((x) => x.id !== f.id),
                        }),
                    },
                  ])
                }
              />
            </Card>
          ))}
        </>
      )}
    </Page>
  );
}
