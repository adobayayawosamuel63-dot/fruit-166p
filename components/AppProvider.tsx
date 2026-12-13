"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { backend, backendMode, type BackendMode } from "@/lib/backend";
import type {
  Fruit,
  NewFruitInput,
  NewRdvInput,
  Profile,
  Rdv,
  Role,
} from "@/lib/types";

export type FruitFlag = "fiche_remplie" | "gs_rempli" | "fiche_info_validee";

interface AppContextValue {
  ready: boolean;
  busy: boolean;
  error: string | null;
  mode: BackendMode;
  profile: Profile | null;
  team: Profile[];
  fruits: Fruit[];
  eventTypes: string[];
  now: Date;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  setRole: (id: string, role: Role) => Promise<boolean>;
  addFruit: (input: NewFruitInput) => Promise<boolean>;
  toggleFlag: (id: string, flag: FruitFlag, value: boolean) => Promise<void>;
  setLevel: (id: string, niveau: number) => Promise<void>;
  deleteFruit: (id: string) => Promise<boolean>;
  addRdv: (fruit: Fruit, input: NewRdvInput) => Promise<boolean>;
  updateRdv: (id: string, patch: Partial<Rdv>) => Promise<void>;
  addEventType: (name: string) => Promise<boolean>;
  removeEventType: (name: string) => Promise<void>;
  resetDemo: () => void;
  clearError: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_TYPES = ["M'anam", "Fête"];

function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return "Une erreur est survenue. Réessayez.";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [team, setTeam] = useState<Profile[]>([]);
  const [fruits, setFruits] = useState<Fruit[]>([]);
  const [eventTypes, setEventTypes] = useState<string[]>(DEFAULT_TYPES);
  const [now, setNow] = useState<Date>(() => new Date());

  const refresh = useCallback(async () => {
    const snapshot = await backend.load();
    setFruits(snapshot.fruits);
    setEventTypes(snapshot.eventTypes.length ? snapshot.eventTypes : DEFAULT_TYPES);
  }, []);

  const refreshTeam = useCallback(async () => {
    setTeam(await backend.listProfiles());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await backend.session();
        if (cancelled) return;
        if (session) {
          setProfile(session);
          await Promise.all([refresh(), refreshTeam()]);
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      } finally {
        if (!cancelled) {
          setNow(new Date());
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh, refreshTeam]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const authenticate = useCallback(
    async (fn: () => Promise<Profile>) => {
      setBusy(true);
      setError(null);
      try {
        const next = await fn();
        setProfile(next);
        await Promise.all([refresh(), refreshTeam()]);
        return true;
      } catch (e) {
        setError(errorMessage(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const run = useCallback(
    async (fn: () => Promise<void>) => {
      setBusy(true);
      setError(null);
      try {
        await fn();
        await refresh();
        return true;
      } catch (e) {
        setError(errorMessage(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      busy,
      error,
      mode: backendMode,
      profile,
      team,
      fruits,
      eventTypes,
      now,
      signIn: (email, password) => authenticate(() => backend.signIn(email, password)),
      signUp: (email, password, fullName) =>
        authenticate(() => backend.signUp(email, password, fullName)),
      signInWithGoogle: async () => {
        setBusy(true);
        setError(null);
        try {
          await backend.signInWithGoogle();
          return true;
        } catch (e) {
          setError(errorMessage(e));
          return false;
        } finally {
          setBusy(false);
        }
      },
      signOut: async () => {
        await backend.signOut();
        setProfile(null);
        setTeam([]);
        setFruits([]);
      },
      setRole: (id, role) =>
        run(async () => {
          await backend.setRole(id, role);
          await refreshTeam();
        }),
      addFruit: (input) =>
        run(async () => {
          if (!profile) throw new Error("Session expirée, reconnectez-vous.");
          await backend.addFruit(input, profile);
        }),
      toggleFlag: async (id, flag, next) => {
        await run(() => backend.updateFruit(id, { [flag]: next }));
      },
      setLevel: async (id, niveau) => {
        await run(() => backend.updateFruit(id, { niveau }));
      },
      deleteFruit: (id) => run(() => backend.deleteFruit(id)),
      addRdv: (fruit, input) => run(() => backend.addRdv(fruit, input)),
      updateRdv: async (id, patch) => {
        await run(() => backend.updateRdv(id, patch));
      },
      addEventType: (name) =>
        run(async () => {
          await backend.addEventType(name);
        }),
      removeEventType: async (name) => {
        await run(() => backend.removeEventType(name));
      },
      resetDemo: () => {
        backend.resetDemo?.();
        setProfile(null);
        setTeam([]);
        setFruits([]);
        setEventTypes(DEFAULT_TYPES);
      },
      clearError: () => setError(null),
    }),
    [
      ready,
      busy,
      error,
      profile,
      team,
      fruits,
      eventTypes,
      now,
      authenticate,
      run,
      refreshTeam,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {error ? (
        <div className="fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4">
          <div className="animate-pop flex max-w-sm items-start gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
            <span className="mt-0.5 shrink-0 text-amber-300">!</span>
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 rounded p-0.5 text-white/60 transition hover:text-white"
              aria-label="Fermer le message"
            >
              ✕
            </button>
          </div>
        </div>
      ) : null}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp doit être utilisé dans <AppProvider>");
  return ctx;
}
