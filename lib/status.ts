import type { Fruit, Rdv, StatutGlobal } from "./types";

export type MissingKey = "creneau" | "fiche" | "gs" | "info" | "confirmation";

export const MISSING_LABELS: Record<MissingKey, string> = {
  creneau: "Créneau",
  fiche: "Fiche",
  gs: "GS",
  info: "Fiche info",
  confirmation: "Confirmation",
};

export interface Evaluation {
  statut: StatutGlobal;
  nextRdv: Rdv | null;
  missing: MissingKey[];
  deadline: Date | null;
  hoursLeft: number | null;
  urgent: boolean;
  levelDone: boolean;
}

export function rdvDateTime(rdv: Pick<Rdv, "date_rdv" | "heure_rdv">): Date {
  return new Date(`${rdv.date_rdv}T${rdv.heure_rdv || "00:00"}:00`);
}

/**
 * Échéance de confirmation : 11h00 le jour du RDV, quelle que soit l'heure du RDV
 * (8h, 9h, 18h…).
 */
export function confirmDeadline(rdv: Pick<Rdv, "date_rdv" | "heure_rdv">): Date {
  return new Date(`${rdv.date_rdv}T11:00:00`);
}

export function prerequisitesOk(fruit: Fruit): boolean {
  return fruit.fiche_remplie && fruit.gs_rempli && fruit.fiche_info_validee;
}

/** Date, heure, lieu et type d'événement sont tous renseignés. */
export function rdvDetailsOk(rdv: Rdv | null): boolean {
  return Boolean(rdv && rdv.date_rdv && rdv.heure_rdv && rdv.lieu && rdv.type_evenement);
}

/**
 * « Fixé » : fiche info validée + détails du RDV + présence confirmée.
 * L'heure du RDV n'entre pas en compte.
 */
export function isFixe(fruit: Fruit, rdv: Rdv | null): boolean {
  return fruit.fiche_info_validee && rdvDetailsOk(rdv) && Boolean(rdv?.est_confirme);
}

export function missingItems(fruit: Fruit, rdv: Rdv | null): MissingKey[] {
  const missing: MissingKey[] = [];
  if (fruit.fiche_remplie === false) missing.push("fiche");
  if (fruit.gs_rempli === false) missing.push("gs");
  if (fruit.fiche_info_validee === false) missing.push("info");
  if (!rdv) {
    missing.push("creneau");
  } else {
    if (!rdvDetailsOk(rdv)) missing.push("creneau");
    if (!rdv.est_confirme) missing.push("confirmation");
  }
  return missing;
}

export function sortRdvs(rdvs: Rdv[]): Rdv[] {
  return [...rdvs].sort((a, b) => {
    const diff = rdvDateTime(a).getTime() - rdvDateTime(b).getTime();
    return diff !== 0 ? diff : a.numero_rdv - b.numero_rdv;
  });
}

/** Prochain RDV à traiter : le premier RDV encore "À venir" (même s'il est déjà passé). */
export function nextRdv(fruit: Fruit): Rdv | null {
  const pending = sortRdvs(fruit.rdvs).filter((r) => r.statut_presence === "À venir");
  return pending[0] ?? null;
}

export function evaluateFruit(fruit: Fruit, now: Date = new Date()): Evaluation {
  const rdv = nextRdv(fruit);
  const levelDone = fruit.niveau >= 5;
  const missing = missingItems(fruit, rdv);

  if (!rdv) {
    const missed = fruit.rdvs.some((r) => r.statut_presence === "Raté");
    return {
      statut: missed ? "Need to fix" : "En préparation",
      nextRdv: null,
      missing: missing.filter((m) => m !== "confirmation"),
      deadline: null,
      hoursLeft: null,
      urgent: false,
      levelDone,
    };
  }

  const deadline = confirmDeadline(rdv);
  const hoursLeft = (deadline.getTime() - now.getTime()) / 3_600_000;
  // Aucun statut ne change avec l'horloge : seul l'utilisateur valide une présence.
  const statut: StatutGlobal = isFixe(fruit, rdv)
    ? levelDone
      ? "Prêt à rentrer"
      : "Fixé"
    : "En attente";

  return {
    statut,
    nextRdv: rdv,
    missing,
    deadline,
    hoursLeft,
    urgent: statut === "En attente" && hoursLeft !== null && hoursLeft <= 4,
    levelDone,
  };
}

export function statutClasses(statut: StatutGlobal): string {
  switch (statut) {
    case "Fixé":
      return "bg-emerald-100 text-emerald-800 ring-emerald-200";
    case "En attente":
      return "bg-amber-100 text-amber-800 ring-amber-200";
    case "Need to fix":
      return "bg-red-100 text-red-700 ring-red-200";
    case "Prêt à rentrer":
      return "bg-violet-100 text-violet-800 ring-violet-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

export function statutDot(statut: StatutGlobal): string {
  switch (statut) {
    case "Fixé":
      return "bg-emerald-500";
    case "En attente":
      return "bg-amber-500";
    case "Need to fix":
      return "bg-red-500";
    case "Prêt à rentrer":
      return "bg-violet-500";
    default:
      return "bg-slate-400";
  }
}

/* ---------- Dates ---------- */

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function dayLabel(dateKey: string, now: Date = new Date()): string {
  const today = toDateKey(now);
  if (dateKey === today) return "Aujourd'hui";
  if (dateKey === toDateKey(addDays(now, 1))) return "Demain";
  if (dateKey === toDateKey(addDays(now, 2))) return "Après-demain";
  return formatDate(dateKey);
}

export function formatDate(dateKey: string): string {
  if (!dateKey) return "—";
  const d = new Date(`${dateKey}T12:00:00`);
  return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

export function formatDateLong(dateKey: string): string {
  if (!dateKey) return "—";
  const d = new Date(`${dateKey}T12:00:00`);
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatTime(heure: string): string {
  return heure ? heure.slice(0, 5).replace(":", "h") : "—";
}

export function formatDeadline(d: Date | null): string {
  if (!d) return "—";
  const time = d
    .toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    .replace(":", "h");
  if (toDateKey(d) === toDateKey(new Date())) return `aujourd'hui à ${time}`;
  return `${dayLabel(toDateKey(d))} à ${time}`;
}

export function formatHoursLeft(hours: number): string {
  if (hours <= 0) return "échéance dépassée";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min restantes`;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return m > 0 ? `${h}h${String(m).padStart(2, "0")} restantes` : `${h}h restantes`;
}
