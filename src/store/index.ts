// PT Rekaindo Global Jasa - Akbar Januar Prioatmojo
// Copyright (c) 2026 PT Rekaindo Global Jasa
// License terms subject to REKA approval.
import {
  configureStore,
  createSlice,
  createSelector,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Dataset, User } from "@/core/types";
import { latestByCase, summarize } from "@/core/catalog";
import { readRole } from "@/firebase/access";
import type { Role } from "@/core/access";
import { listPublished } from "@/data/projectMaster";
import type { ProjectMaster } from "@/core/projectMaster";
import { loadDataset, getProfile, saveProfile } from "@/data/database";
import { buildUnitProgress } from "@/core/progress";
import { publishUnitProgress } from "@/data/progress";
import { localProjectId } from "@/core/projectMaster";
import { trainsetKey } from "@/core/trainset";

type Account = { uid: string; email: string };
type State = Dataset & {
  user: User | null;
  account: Account | null;
  role: Role | null;
  authReady: boolean;
  ready: boolean;
  localError: string | null;
  generation: number;
  active: string | null;
  published: ProjectMaster[];
  catalogBusy: boolean;
  catalogLoaded: boolean;
  catalogError: string | null;
  progressSync: "idle" | "syncing" | "synced" | "error";
  progressError: string | null;
};
const initial: State = {
  user: null,
  account: null,
  role: null,
  authReady: false,
  ready: false,
  localError: null,
  generation: 0,
  active: null,
  published: [],
  catalogBusy: false,
  catalogLoaded: false,
  catalogError: null,
  progressSync: "idle",
  progressError: null,
  projects: [],
  units: [],
  sheets: [],
  results: [],
  cases: [],
  locked_sheets: [],
};
const slice = createSlice({
  name: "engtest",
  initialState: initial,
  reducers: {
    setSession(s, a: PayloadAction<Account | null>) {
      return {
        ...initial,
        account: a.payload,
        authReady: true,
        ready: !a.payload,
        generation: s.generation + 1,
      };
    },
    setRole(s, a: PayloadAction<{ generation: number; role: Role | null }>) {
      if (s.generation === a.payload.generation) {
        if (s.role !== a.payload.role) {
          s.projects = [];
          s.units = [];
          s.sheets = [];
          s.results = [];
          s.cases = [];
          s.locked_sheets = [];
          s.active = null;
        }
        s.role = a.payload.role;
      }
    },
    setReady(
      s,
      a: PayloadAction<{ generation: number; error: string | null }>,
    ) {
      if (s.generation === a.payload.generation) {
        s.ready = true;
        s.localError = a.payload.error;
      }
    },
    setUser(s, a: PayloadAction<User>) {
      if (s.account?.uid !== a.payload.id) return;
      if (s.user?.id !== a.payload.id) {
        s.projects = [];
        s.units = [];
        s.sheets = [];
        s.results = [];
        s.cases = [];
        s.locked_sheets = [];
        s.active = null;
      }
      s.user = a.payload;
    },
    setDataset(s, a: PayloadAction<Dataset>) {
      Object.assign(s, a.payload);
      if (!s.projects.some((p) => p.id === s.active && !p.archived))
        s.active = s.projects.find((p) => !p.archived)?.id || null;
    },
    setCatalogLoading(s, a: PayloadAction<number>) {
      if (s.generation === a.payload) s.catalogBusy = true;
    },
    setCatalog(
      s,
      a: PayloadAction<{
        generation: number;
        projects?: ProjectMaster[];
        error: string | null;
      }>,
    ) {
      if (s.generation !== a.payload.generation) return;
      s.catalogBusy = false;
      s.catalogLoaded = true;
      s.catalogError = a.payload.error;
      if (a.payload.projects) s.published = a.payload.projects;
    },
    setProgressSync(
      s,
      a: PayloadAction<{
        generation: number;
        status: "idle" | "syncing" | "synced" | "error";
        error: string | null;
      }>,
    ) {
      if (s.generation === a.payload.generation) {
        s.progressSync = a.payload.status;
        s.progressError = a.payload.error;
      }
    },
    setActive(s, a: PayloadAction<string>) {
      if (s.projects.some((p) => p.id === a.payload && !p.archived))
        s.active = a.payload;
    },
  },
});
export const store = configureStore({ reducer: { engtest: slice.reducer } });
export const {
  setSession,
  setRole,
  setReady,
  setUser,
  setDataset,
  setCatalogLoading,
  setCatalog,
  setActive,
  setProgressSync,
} = slice.actions;
type Root = ReturnType<typeof store.getState>;
export const useAppSelector = useSelector.withTypes<Root>();
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
const cases = (r: Root) => r.engtest.cases,
  results = (r: Root) => r.engtest.results,
  active = (r: Root) => r.engtest.active || "";
export const selectStats = createSelector(
  [cases, results, active],
  (all, records, pid) =>
    summarize(
      all.filter((c) => c.project_id === pid),
      records,
      pid,
    ),
);
export const selectLatest = createSelector([results, active], latestByCase);
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Terjadi kesalahan.";
function current(owner: string, generation: number) {
  const s = store.getState().engtest;
  return s.account?.uid === owner && s.generation === generation;
}

export async function refresh(owner: string) {
  const generation = store.getState().engtest.generation;
  if (!current(owner, generation)) throw new Error("Sesi telah berubah.");
  const data = await loadDataset(owner);
  if (current(owner, generation) && store.getState().engtest.user?.id === owner)
    store.dispatch(setDataset(data));
}
export async function selectProject(owner: string, id: string) {
  if (store.getState().engtest.account?.uid !== owner)
    throw new Error("Sesi telah berubah.");
  store.dispatch(setActive(id));
  try {
    await AsyncStorage.setItem("engtest.active." + owner, id);
  } catch {
    /* Preference is optional. */
  }
}
async function hydrate(profile: User, generation: number) {
  if (store.getState().engtest.role === "QE") {
    if (current(profile.id, generation)) store.dispatch(setUser(profile));
    return;
  }
  const data = await loadDataset(profile.id);
  let activeId: string | null = null;
  try {
    activeId = await AsyncStorage.getItem("engtest.active." + profile.id);
  } catch {
    /* Default to first active project. */
  }
  if (!current(profile.id, generation)) return;
  store.dispatch(setUser(profile));
  store.dispatch(setDataset(data));
  if (activeId) store.dispatch(setActive(activeId));
}
export async function boot() {
  const { account, generation } = store.getState().engtest;
  if (!account) return;
  let error: string | null = null;
  try {
    const role = await readRole(account.uid);
    if (!current(account.uid, generation)) return;
    store.dispatch(setRole({ generation, role }));
    if (role) {
      const profile = await getProfile(account.uid);
      if (profile) await hydrate(profile, generation);
    }
  } catch (e) {
    error = errorText(e);
  } finally {
    store.dispatch(setReady({ generation, error }));
  }
  if (error && current(account.uid, generation)) throw new Error(error);
}
export async function beginSession(account: Account | null) {
  store.dispatch(setSession(account));
  if (account) await boot();
}
export async function updateProfile(input: { name: string; email: string }) {
  const { account, generation } = store.getState().engtest;
  if (!account || !store.getState().engtest.role)
    throw new Error("Akses akun belum aktif.");
  const profile = await saveProfile(account.uid, input);
  if (!current(account.uid, generation)) throw new Error("Sesi telah berubah.");
  await hydrate(profile, generation);
}

let syncInFlight: Promise<void> | null = null;
export function syncQCProgress(): Promise<void> {
  if (syncInFlight) return syncInFlight;
  const state = store.getState().engtest,
    owner = state.account?.uid,
    generation = state.generation;
  if (!owner || state.role !== "QC" || !state.user || !state.published.length)
    return Promise.resolve();
  const user = state.user,
    catalog = state.published;
  const work = (async () => {
    store.dispatch(
      setProgressSync({ generation, status: "syncing", error: null }),
    );
    try {
      const data = await loadDataset(owner);
      for (const master of catalog) {
        const pid = localProjectId(master.id);
        for (const unit of data.units.filter(
          (u) =>
            u.project_id === pid &&
            master.trainsets.some(
              (x) => trainsetKey(x) === trainsetKey(u.trainset),
            ),
        )) {
          if (!current(owner, generation)) return;
          const canonical = master.trainsets.find(
            (x) => trainsetKey(x) === trainsetKey(unit.trainset),
          )!;
          const payload = {
            ...buildUnitProgress(data, unit, master.id, owner, user.name),
            trainset: canonical,
          };
          const cacheKey = "engtest.progress." + owner + "." + unit.id;
          const checksum = JSON.stringify(payload);
          let previous: string | null = null;
          try {
            previous = await AsyncStorage.getItem(cacheKey);
          } catch {
            /* Cache is optional. */
          }
          if (previous === checksum) continue;
          await publishUnitProgress(owner, payload);
          try {
            await AsyncStorage.setItem(cacheKey, checksum);
          } catch {
            /* A later focus can retry. */
          }
        }
      }
      if (current(owner, generation))
        store.dispatch(
          setProgressSync({ generation, status: "synced", error: null }),
        );
    } catch (e) {
      if (current(owner, generation))
        store.dispatch(
          setProgressSync({ generation, status: "error", error: errorText(e) }),
        );
    }
  })();
  syncInFlight = work.finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}

export async function syncPublished() {
  const state = store.getState().engtest,
    owner = state.account?.uid,
    generation = state.generation;
  if (!owner || state.role !== "QC" || state.catalogBusy) return;
  store.dispatch(setCatalogLoading(generation));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const projects = await Promise.race([
      listPublished(owner),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(Error("Koneksi project tidak tersedia.")),
          10000,
        );
      }),
    ]);
    if (current(owner, generation)) {
      store.dispatch(setCatalog({ generation, projects, error: null }));
      void syncQCProgress();
    }
  } catch (e) {
    if (current(owner, generation))
      store.dispatch(setCatalog({ generation, error: errorText(e) }));
  } finally {
    if (timer) clearTimeout(timer);
  }
}
