"use client";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type {
  Fruit,
  Genre,
  NewFruitInput,
  NewRdvInput,
  Profile,
  Rdv,
  Role,
  Snapshot,
} from "./types";

export type BackendMode = "demo" | "supabase";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const backendMode: BackendMode =
  SUPABASE_URL && SUPABASE_KEY ? "supabase" : "demo";

export interface Backend {
  mode: BackendMode;
  session(): Promise<Profile | null>;
  signIn(email: string, password: string): Promise<Profile>;
  signUp(email: string, password: string, fullName: string): Promise<Profile>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  listProfiles(): Promise<Profile[]>;
  setRole(id: string, role: Role): Promise<void>;
  load(): Promise<Snapshot>;
  addFruit(input: NewFruitInput, owner: Profile): Promise<void>;
  updateFruit(
    id: string,
    patch: Partial<
      Pick<
        Fruit,
        "fiche_remplie" | "gs_rempli" | "fiche_info_validee" | "niveau"
      >
    >,
  ): Promise<void>;
  deleteFruit(id: string): Promise<void>;
  addRdv(fruit: Fruit, input: NewRdvInput): Promise<void>;
  updateRdv(id: string, patch: Partial<Rdv>): Promise<void>;
  addEventType(name: string): Promise<void>;
  removeEventType(name: string): Promise<void>;
  resetDemo?(): void;
}

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email ou mot de passe incorrect.";
  if (m.includes("email not confirmed"))
    return "Votre email n'est pas encore confirmé. Vérifiez votre boîte mail.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Un compte existe déjà avec cet email.";
  if (m.includes("password should be at least"))
    return "Le mot de passe doit contenir au moins 6 caractères.";
  if (m.includes("row-level security"))
    return "Action refusée par les règles de sécurité Supabase (RLS).";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "Connexion impossible. Vérifiez votre réseau puis réessayez.";
  return message;
}

/* ============================================================
   Backend Supabase
   ============================================================ */

let supabase: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Nécessaire pour récupérer la session au retour de la redirection Google.
        detectSessionInUrl: true,
      },
    });
  }
  return supabase;
}

const FRUIT_COLUMNS =
  "id, vrai_nom, nom_symbolique, genre, parrain_nom, date_rencontre, heure_rencontre, owner_id, owner_nom, niveau, fiche_remplie, gs_rempli, fiche_info_validee, created_at, rdvs(*)";

function normalizeFruit(row: Record<string, unknown>): Fruit {
  const rdvs = Array.isArray(row.rdvs) ? (row.rdvs as Rdv[]) : [];
  return {
    ...(row as unknown as Fruit),
    rdvs: rdvs.sort((a, b) => a.numero_rdv - b.numero_rdv),
  };
}

/** Récupère le profil connecté, ou le crée (premier profil de la table = admin). */
async function ensureProfile(user: User): Promise<Profile> {
  const existing = await fetchProfile(user.id, user.email);
  if (existing) return existing;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    (meta.full_name as string | undefined) ??
    (meta.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Utilisateur";

  const { count } = await db()
    .from("profiles")
    .select("id", { count: "exact", head: true });
  const role: Role = (count ?? 0) === 0 ? "admin" : "user";

  const { data: created, error } = await db()
    .from("profiles")
    .insert({ id: user.id, full_name: fullName, email: user.email, role })
    .select("id, full_name, role")
    .single();
  if (error) {
    const retry = await fetchProfile(user.id, user.email);
    if (retry) return retry;
    return { id: user.id, full_name: fullName, role: "user", email: user.email };
  }
  return { ...(created as Profile), email: user.email };
}

/** Session courante, avec une seconde chance au retour d'une redirection OAuth. */
async function currentUser(): Promise<User | null> {
  const { data } = await db().auth.getSession();
  if (data.session?.user) return data.session.user;
  if (
    typeof window !== "undefined" &&
    /(access_token|code)=/.test(window.location.hash + window.location.search)
  ) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    const retry = await db().auth.getSession();
    return retry.data.session?.user ?? null;
  }
  return null;
}

async function fetchProfile(userId: string, email?: string): Promise<Profile | null> {
  const { data, error } = await db()
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(friendlyError(error.message));
  if (!data) return null;
  return { ...(data as Profile), email: (data as Profile).email ?? email };
}

const supabaseBackend: Backend = {
  mode: "supabase",

  async session() {
    const user = await currentUser();
    if (!user) return null;
    return ensureProfile(user);
  },

  async signInWithGoogle() {
    const { error } = await db().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) throw new Error(friendlyError(error.message));
  },

  async signIn(email, password) {
    const { data, error } = await db().auth.signInWithPassword({ email, password });
    if (error) throw new Error(friendlyError(error.message));
    if (!data.user) throw new Error("Connexion impossible.");
    const profile = await fetchProfile(data.user.id, data.user.email);
    if (!profile) throw new Error("Profil introuvable : vérifiez que le schéma SQL Supabase est installé.");
    return profile;
  },

  async signUp(email, password, fullName) {
    const { data, error } = await db().auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw new Error(friendlyError(error.message));
    if (!data.session || !data.user) {
      throw new Error(
        "Compte créé. Confirmez votre email puis connectez-vous (ou désactivez la confirmation d'email dans Supabase > Authentication).",
      );
    }
    const profile = await fetchProfile(data.user.id, data.user.email);
    return (
      profile ?? { id: data.user.id, full_name: fullName, role: "user", email }
    );
  },

  async signOut() {
    await db().auth.signOut();
  },

  async listProfiles() {
    const { data, error } = await db()
      .from("profiles")
      .select("id, full_name, role, email")
      .order("full_name", { ascending: true });
    if (error) {
      // Schéma antérieur sans colonne email : on reste fonctionnel.
      const fallback = await db()
        .from("profiles")
        .select("id, full_name, role")
        .order("full_name", { ascending: true });
      if (fallback.error) throw new Error(friendlyError(fallback.error.message));
      return (fallback.data ?? []) as Profile[];
    }
    return (data ?? []) as Profile[];
  },

  async setRole(id, role) {
    const { data } = await db().auth.getUser();
    if (data.user?.id === id) {
      throw new Error("Vous ne pouvez pas modifier votre propre rôle.");
    }
    const { error } = await db().from("profiles").update({ role }).eq("id", id);
    if (error) throw new Error(friendlyError(error.message));
  },

  async load() {
    const [fruitsRes, eventsRes] = await Promise.all([
      db().from("fruits").select(FRUIT_COLUMNS).order("created_at", { ascending: false }),
      db().from("event_types").select("name").order("name", { ascending: true }),
    ]);
    if (fruitsRes.error) throw new Error(friendlyError(fruitsRes.error.message));
    if (eventsRes.error) throw new Error(friendlyError(eventsRes.error.message));
    return {
      fruits: (fruitsRes.data ?? []).map((row) => normalizeFruit(row as Record<string, unknown>)),
      eventTypes: (eventsRes.data ?? []).map((e) => (e as { name: string }).name),
    };
  },

  async addFruit(input, owner) {
    const { rdv, ...fruit } = input;
    const { data, error } = await db()
      .from("fruits")
      .insert({
        ...fruit,
        owner_id: owner.id,
        owner_nom: owner.full_name,
        niveau: 1,
      })
      .select("id")
      .single();
    if (error) throw new Error(friendlyError(error.message));
    if (!rdv || !data) return;
    const { error: rdvError } = await db().from("rdvs").insert({
      fruit_id: (data as { id: string }).id,
      numero_rdv: 1,
      ...rdv,
      est_confirme: false,
      statut_presence: "À venir",
    });
    if (rdvError) throw new Error(friendlyError(rdvError.message));
  },

  async updateFruit(id, patch) {
    const { error } = await db().from("fruits").update(patch).eq("id", id);
    if (error) throw new Error(friendlyError(error.message));
  },

  async deleteFruit(id) {
    const { error } = await db().from("fruits").delete().eq("id", id);
    if (error) throw new Error(friendlyError(error.message));
  },

  async addRdv(fruit, input) {
    const numero = fruit.rdvs.reduce((max, r) => Math.max(max, r.numero_rdv), 0) + 1;
    const { error } = await db().from("rdvs").insert({
      fruit_id: fruit.id,
      numero_rdv: numero,
      ...input,
      est_confirme: false,
      statut_presence: "À venir",
    });
    if (error) throw new Error(friendlyError(error.message));
  },

  async updateRdv(id, patch) {
    const { error } = await db().from("rdvs").update(patch).eq("id", id);
    if (!error) return;
    // Base pas encore migrée : la colonne note peut manquer.
    if (patch.note !== undefined && /note/i.test(error.message)) {
      const { note: _note, ...rest } = patch;
      const { error: retryError } = await db().from("rdvs").update(rest).eq("id", id);
      if (retryError) throw new Error(friendlyError(retryError.message));
      return;
    }
    throw new Error(friendlyError(error.message));
  },

  async addEventType(name) {
    const { error } = await db().from("event_types").insert({ name });
    if (error) throw new Error(friendlyError(error.message));
  },

  async removeEventType(name) {
    const { error } = await db().from("event_types").delete().eq("name", name);
    if (error) throw new Error(friendlyError(error.message));
  },
};

/* ============================================================
   Backend démo (localStorage, aucun serveur requis)
   ============================================================ */

const LS = {
  profiles: "fruit.demo.profiles.v1",
  session: "fruit.demo.session.v1",
  fruits: "fruit.demo.fruits.v1",
  rdvs: "fruit.demo.rdvs.v1",
  events: "fruit.demo.events.v1",
  seeded: "fruit.demo.seeded.v1",
};

type DemoProfile = Profile & { password: string };

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function timeKey(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function hoursFromNow(hours: number): { date_rdv: string; heure_rdv: string } {
  const d = new Date(Date.now() + hours * 3_600_000);
  d.setSeconds(0, 0);
  return { date_rdv: dateKey(d), heure_rdv: timeKey(d) };
}

function dayOffset(days: number, heure: string): { date_rdv: string; heure_rdv: string } {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return { date_rdv: dateKey(d), heure_rdv: heure };
}

function seedDemo(owner: Profile) {
  if (read(LS.seeded, false)) return;
  const now = new Date().toISOString();
  const fruits: Fruit[] = [];
  const rdvs: Rdv[] = [];

  const add = (
    id: string,
    vrai_nom: string,
    nom_symbolique: string,
    genre: Genre,
    parrain_nom: string,
    niveau: number,
    checks: [boolean, boolean, boolean],
    rencontre: { date_rencontre: string; heure_rencontre: string },
    rdv?: {
      slot: { date_rdv: string; heure_rdv: string };
      lieu: string;
      type: string;
      confirme: boolean;
      presence: Rdv["statut_presence"];
    },
  ) => {
    fruits.push({
      id,
      vrai_nom,
      nom_symbolique,
      genre,
      parrain_nom,
      owner_id: owner.id,
      owner_nom: owner.full_name,
      niveau,
      fiche_remplie: checks[0],
      gs_rempli: checks[1],
      fiche_info_validee: checks[2],
      date_rencontre: rencontre.date_rencontre,
      heure_rencontre: rencontre.heure_rencontre,
      created_at: now,
      rdvs: [],
    });
    if (rdv) {
      rdvs.push({
        id: `${id}-rdv1`,
        fruit_id: id,
        numero_rdv: 1,
        date_rdv: rdv.slot.date_rdv,
        heure_rdv: rdv.slot.heure_rdv,
        lieu: rdv.lieu,
        type_evenement: rdv.type,
        est_confirme: rdv.confirme,
        statut_presence: rdv.presence,
        created_at: now,
      });
    }
  };

  const rencontre = (days: number, heure: string) => ({
    date_rencontre: dayOffset(days, heure).date_rdv,
    heure_rencontre: heure,
  });

  add(
    "demo-ananas",
    "Awa Traoré",
    "Ananas",
    "Femme",
    "Ruth",
    3,
    [true, true, true],
    rencontre(-2, "17:30"),
    {
      slot: hoursFromNow(3),
      lieu: "Salle Bethel",
      type: "M'anam",
      confirme: true,
      presence: "À venir",
    },
  );
  add(
    "demo-mangue",
    "Koffi Adjei",
    "Mangue",
    "Homme",
    "Emmanuel",
    2,
    [true, false, true],
    rencontre(-5, "15:00"),
    {
      slot: dayOffset(1, "10:00"),
      lieu: "Centre-ville",
      type: "M'anam",
      confirme: false,
      presence: "À venir",
    },
  );
  add(
    "demo-citron",
    "Sarah Mensah",
    "Citron",
    "Femme",
    "Ruth",
    2,
    [true, true, false],
    rencontre(-1, "11:00"),
    {
      slot: dayOffset(-1, "11:00"),
      lieu: "Salle Bethel",
      type: "Fête",
      confirme: false,
      presence: "Raté",
    },
  );
  add(
    "demo-goyave",
    "Jonathan Boateng",
    "Goyave",
    "Homme",
    "Emmanuel",
    4,
    [true, true, true],
    rencontre(-10, "09:30"),
    {
      slot: dayOffset(3, "16:00"),
      lieu: "Domicile",
      type: "Fête",
      confirme: true,
      presence: "À venir",
    },
  );
  add(
    "demo-passion",
    "Grace Nkrumah",
    "Fruit de la passion",
    "Femme",
    "Ruth",
    5,
    [true, true, true],
    rencontre(-20, "14:00"),
    {
      slot: dayOffset(5, "09:00"),
      lieu: "Salle Bethel",
      type: "M'anam",
      confirme: true,
      presence: "À venir",
    },
  );
  add(
    "demo-kiwi",
    "Marc Diallo",
    "Kiwi",
    "Homme",
    "Emmanuel",
    1,
    [false, false, false],
    rencontre(0, "08:15"),
  );
  add(
    "demo-papaye",
    "David Kouassi",
    "Papaye",
    "Homme",
    "Ruth",
    3,
    [true, true, true],
    rencontre(-3, "13:00"),
    {
      slot: hoursFromNow(1),
      lieu: "Salle Bethel",
      type: "M'anam",
      confirme: false,
      presence: "À venir",
    },
  );

  write(LS.fruits, fruits);
  write(LS.rdvs, rdvs);
  write(LS.events, ["M'anam", "Fête"]);
  write(LS.seeded, true);
}

function currentDemoProfile(): DemoProfile | null {
  const id = read<string | null>(LS.session, null);
  if (!id) return null;
  return read<DemoProfile[]>(LS.profiles, []).find((p) => p.id === id) ?? null;
}

function publicProfile(p: DemoProfile): Profile {
  const { id, full_name, role } = p;
  return { id, full_name, role, email: p.email };
}

// Deux coéquipiers fictifs pour tester la promotion / rétrogradation immédiatement.
const DEMO_TEAM = [
  { id: "demo-user-ruth", email: "ruth@fruit.demo", full_name: "Ruth Mensah" },
  { id: "demo-user-emmanuel", email: "emmanuel@fruit.demo", full_name: "Emmanuel Adjei" },
];

function ensureDemoTeam(): DemoProfile[] {
  const profiles = read<DemoProfile[]>(LS.profiles, []);
  if (profiles.length === 0) return profiles;
  const missing = DEMO_TEAM.filter((m) => !profiles.some((p) => p.email === m.email));
  if (missing.length === 0) return profiles;
  const next: DemoProfile[] = [
    ...profiles,
    ...missing.map((m) => ({ ...m, role: "user" as const, password: "demo1234" })),
  ];
  write(LS.profiles, next);
  return next;
}

const demoBackend: Backend = {
  mode: "demo",

  async session() {
    const profile = currentDemoProfile();
    return profile ? publicProfile(profile) : null;
  },

  async signIn(email, password) {
    const profile = read<DemoProfile[]>(LS.profiles, []).find(
      (p) => p.email?.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!profile || profile.password !== password) {
      throw new Error("Email ou mot de passe incorrect.");
    }
    write(LS.session, profile.id);
    return publicProfile(profile);
  },

  async signUp(email, password, fullName) {
    const cleaned = email.trim().toLowerCase();
    const profiles = read<DemoProfile[]>(LS.profiles, []);
    if (profiles.some((p) => p.email?.toLowerCase() === cleaned)) {
      throw new Error("Un compte existe déjà avec cet email.");
    }
    const profile: DemoProfile = {
      id: uid(),
      email: cleaned,
      full_name: fullName.trim() || cleaned.split("@")[0],
      role: profiles.length === 0 ? "admin" : "user",
      password,
    };
    write(LS.profiles, [...profiles, profile]);
    write(LS.session, profile.id);
    seedDemo(profile);
    return publicProfile(profile);
  },

  async signInWithGoogle() {
    throw new Error(
      "La connexion Google nécessite le mode Supabase : renseignez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY, activez le fournisseur Google dans Supabase, puis réessayez.",
    );
  },

  async signOut() {
    if (typeof window !== "undefined") window.localStorage.removeItem(LS.session);
  },

  async listProfiles() {
    return ensureDemoTeam().map(publicProfile);
  },

  async setRole(id, role) {
    const me = currentDemoProfile();
    if (!me || me.role !== "admin") {
      throw new Error("Action réservée aux administrateurs.");
    }
    if (id === me.id) {
      throw new Error("Vous ne pouvez pas modifier votre propre rôle d'administrateur.");
    }
    const profiles = ensureDemoTeam();
    if (!profiles.some((p) => p.id === id)) throw new Error("Utilisateur introuvable.");
    write(
      LS.profiles,
      profiles.map((p) => (p.id === id ? { ...p, role } : p)),
    );
  },

  async load() {
    ensureDemoTeam();
    const fruits = read<Fruit[]>(LS.fruits, []).map((f) => ({ ...f, rdvs: [] as Rdv[] }));
    const rdvs = read<Rdv[]>(LS.rdvs, []);
    for (const fruit of fruits) {
      fruit.rdvs = rdvs
        .filter((r) => r.fruit_id === fruit.id)
        .sort((a, b) => a.numero_rdv - b.numero_rdv);
    }
    fruits.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return { fruits, eventTypes: read<string[]>(LS.events, ["M'anam", "Fête"]) };
  },

  async addFruit(input, owner) {
    const { rdv, ...fruitInput } = input;
    const fruits = read<Fruit[]>(LS.fruits, []);
    const fruit: Fruit = {
      id: uid(),
      ...fruitInput,
      owner_id: owner.id,
      owner_nom: owner.full_name,
      niveau: 1,
      fiche_remplie: false,
      gs_rempli: false,
      fiche_info_validee: false,
      created_at: new Date().toISOString(),
      rdvs: [],
    };
    write(LS.fruits, [fruit, ...fruits]);
    if (rdv) {
      const rdvs = read<Rdv[]>(LS.rdvs, []);
      rdvs.push({
        id: uid(),
        fruit_id: fruit.id,
        numero_rdv: 1,
        ...rdv,
        est_confirme: false,
        statut_presence: "À venir",
        created_at: new Date().toISOString(),
      });
      write(LS.rdvs, rdvs);
    }
  },

  async updateFruit(id, patch) {
    write(
      LS.fruits,
      read<Fruit[]>(LS.fruits, []).map((f) => (f.id === id ? { ...f, ...patch } : f)),
    );
  },

  async deleteFruit(id) {
    write(LS.fruits, read<Fruit[]>(LS.fruits, []).filter((f) => f.id !== id));
    write(LS.rdvs, read<Rdv[]>(LS.rdvs, []).filter((r) => r.fruit_id !== id));
  },

  async addRdv(fruit, input) {
    const rdvs = read<Rdv[]>(LS.rdvs, []);
    const numero = fruit.rdvs.reduce((max, r) => Math.max(max, r.numero_rdv), 0) + 1;
    rdvs.push({
      id: uid(),
      fruit_id: fruit.id,
      numero_rdv: numero,
      ...input,
      est_confirme: false,
      statut_presence: "À venir",
      created_at: new Date().toISOString(),
    });
    write(LS.rdvs, rdvs);
  },

  async updateRdv(id, patch) {
    write(
      LS.rdvs,
      read<Rdv[]>(LS.rdvs, []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  },

  async addEventType(name) {
    const events = read<string[]>(LS.events, ["M'anam", "Fête"]);
    if (!events.includes(name)) write(LS.events, [...events, name].sort());
  },

  async removeEventType(name) {
    write(
      LS.events,
      read<string[]>(LS.events, ["M'anam", "Fête"]).filter((e) => e !== name),
    );
  },

  resetDemo() {
    if (typeof window === "undefined") return;
    for (const key of Object.values(LS)) window.localStorage.removeItem(key);
  },
};

export const backend: Backend = backendMode === "supabase" ? supabaseBackend : demoBackend;
