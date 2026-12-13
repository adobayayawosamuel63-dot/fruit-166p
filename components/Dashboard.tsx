"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useApp } from "./AppProvider";
import FruitCard from "./FruitCard";
import {
  DeleteFruitModal,
  MissedRdvModal,
  NewFruitModal,
  NewRdvModal,
  SettingsModal,
  TeamModal,
} from "./modals";
import type { Fruit, NewRdvInput, Presence, Rdv } from "@/lib/types";
import type { FruitFlag } from "./AppProvider";
import {
  MISSING_LABELS,
  addDays,
  evaluateFruit,
  formatDate,
  formatDateLong,
  formatDeadline,
  formatHoursLeft,
  formatTime,
  isFixe,
  nextRdv,
  rdvDateTime,
  toDateKey,
  type Evaluation,
} from "@/lib/status";
import { Logo, cn } from "./ui";
import Icon, { type IconName } from "./icons";

type Tab = "today" | "tomorrow" | "after" | "all";

type ModalState =
  | { type: "new" }
  | { type: "rdv"; fruitId: string }
  | { type: "missed"; fruitId: string; rdvId: string }
  | { type: "delete"; fruitId: string }
  | null;

type FixFilter = "all" | "fixed" | "unfixed";
type DateFilter = "all" | "fixed" | "unfixed";

const FIX_OPTIONS: { key: FixFilter; label: string }[] = [
  { key: "all", label: "Tous" },
  { key: "fixed", label: "Fixés uniquement" },
  { key: "unfixed", label: "Non fixés uniquement" },
];

const DATE_OPTIONS: { key: DateFilter; label: string }[] = [
  { key: "all", label: "Toutes les dates" },
  { key: "fixed", label: "Fixés à cette date" },
  { key: "unfixed", label: "Non fixés à cette date" },
];

/** Groupe de boutons exclusifs servant de filtre. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (key: T) => void;
}) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => onChange(option.key)}
            aria-pressed={value === option.key}
            className={cn(
              "rounded-full px-2.5 py-1.5 text-[11px] font-bold transition",
              value === option.key
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const TABS: { key: Tab; label: string }[] = [
  { key: "today", label: "Aujourd'hui" },
  { key: "tomorrow", label: "Demain" },
  { key: "after", label: "Après-demain" },
  { key: "all", label: "Tous" },
];

const LONG_DATE = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

interface AlertItem {
  id: string;
  name: string;
  detail: string;
}

function missingText(ev: Evaluation): string {
  const labels = ev.missing
    .filter((m) => m !== "creneau" && m !== "confirmation")
    .map((m) => MISSING_LABELS[m]);
  if (ev.nextRdv && !ev.nextRdv.est_confirme) labels.push("confirmation");
  return labels.length ? `manque ${labels.join(", ")}` : "à finaliser";
}

function needFixDetail(ev: Evaluation): string {
  if (!ev.nextRdv) return "aucun créneau — à refixer";
  if (ev.nextRdv.statut_presence === "Raté") return "RDV raté — à refixer";
  return `échéance passée (${formatDeadline(ev.deadline)}) — ${missingText(ev)}`;
}

function AlertSection({
  tone,
  icon,
  title,
  items,
}: {
  tone: "red" | "amber" | "violet";
  icon: IconName;
  title: string;
  items: AlertItem[];
}) {
  if (!items.length) return null;
  const styles = {
    red: "border-red-200 bg-red-50/80 text-red-800",
    amber: "border-amber-200 bg-amber-50/80 text-amber-900",
    violet: "border-violet-200 bg-violet-50/80 text-violet-800",
  }[tone];
  return (
    <div className={cn("rounded-xl border p-3", styles)}>
      <div className="flex items-center gap-2">
        <Icon name={icon} className="h-4 w-4 shrink-0" />
        <p className="text-[11px] font-bold uppercase tracking-wide">{title}</p>
        <span className="ml-auto rounded-full bg-white/70 px-1.5 py-0.5 text-[11px] font-bold">
          {items.length}
        </span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {items.slice(0, 4).map((item) => (
          <li key={item.id} className="flex flex-wrap items-baseline gap-x-2 text-sm leading-snug">
            <span className="font-bold">{item.name}</span>
            <span className="text-xs opacity-80">{item.detail}</span>
          </li>
        ))}
        {items.length > 4 ? (
          <li className="text-[11px] font-semibold opacity-70">
            +{items.length - 4} autre{items.length - 4 > 1 ? "s" : ""}
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Groupe de cartes pour une date : « ont eu l'événement » / « ne l'ont pas eu ». */
function DayGroup({
  tone,
  icon,
  title,
  hint,
  rows,
  render,
}: {
  tone: "emerald" | "slate";
  icon: IconName;
  title: string;
  hint: string;
  rows: { fruit: Fruit; ev: Evaluation }[];
  render: (row: { fruit: Fruit; ev: Evaluation }) => ReactNode;
}) {
  const styles =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-slate-200 bg-slate-100 text-slate-600";
  return (
    <section className="space-y-2">
      <div className={cn("flex items-center gap-2 rounded-xl border px-3 py-2", styles)}>
        <Icon name={icon} className="h-4 w-4 shrink-0" />
        <p className="text-[11px] font-bold uppercase tracking-wide">{title}</p>
        <span className="ml-auto rounded-full bg-white/80 px-1.5 py-0.5 text-[11px] font-bold">
          {rows.length}
        </span>
      </div>
      {rows.length ? (
        <div className="space-y-3">{rows.map(render)}</div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-400">
          {hint}
        </p>
      )}
    </section>
  );
}

/** Minuscules sans accents, pour une recherche tolérante. */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Récapitulatif prêt à coller dans WhatsApp ou Telegram. */
function buildProgramme(
  rows: { fruit: Fruit; ev: Evaluation }[],
  dateKey: string,
): string {
  const entries = rows
    .flatMap(({ fruit, ev }) => {
      const duJour = fruit.rdvs.filter((rdv) => rdv.date_rdv === dateKey);
      const rdvs = duJour.length ? duJour : ev.nextRdv ? [ev.nextRdv] : [];
      return rdvs.map((rdv) => ({ fruit, ev, rdv }));
    })
    .sort((a, b) => a.rdv.heure_rdv.localeCompare(b.rdv.heure_rdv));

  const lines = [`Programme du ${formatDateLong(dateKey)}`, `${entries.length} rendez-vous`];
  for (const { fruit, ev, rdv } of entries) {
    lines.push(
      "",
      `${formatTime(rdv.heure_rdv)} — ${fruit.nom_symbolique} (${fruit.vrai_nom})`,
      `Lieu : ${rdv.lieu || "à préciser"}`,
      `Type : ${rdv.type_evenement || "à préciser"}`,
      `Parrain : ${fruit.parrain_nom || "—"}`,
      `Statut : ${ev.statut}`,
    );
  }
  return lines.join("\n");
}

export default function Dashboard() {
  const {
    profile,
    fruits,
    eventTypes,
    now,
    busy,
    mode,
    addFruit,
    toggleFlag,
    setLevel,
    deleteFruit,
    addRdv,
    updateRdv,
  } = useApp();

  const [tab, setTab] = useState<Tab>("today");
  // Date choisie librement (calendrier / flèches). Null = onglet rapide actif.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState<"all" | "mine">("all");
  const [fixFilter, setFixFilter] = useState<FixFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [apporteur, setApporteur] = useState("all");
  const [harvestDate, setHarvestDate] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);

  const isAdmin = profile?.role === "admin";

  const evaluated = useMemo(() => {
    const rows = fruits.map((fruit) => ({ fruit, ev: evaluateFruit(fruit, now) }));
    rows.sort((a, b) => {
      const ta = a.ev.nextRdv ? rdvDateTime(a.ev.nextRdv).getTime() : Number.POSITIVE_INFINITY;
      const tb = b.ev.nextRdv ? rdvDateTime(b.ev.nextRdv).getTime() : Number.POSITIVE_INFINITY;
      return ta - tb;
    });
    return rows;
  }, [fruits, now]);

  const counts = useMemo(() => {
    const countFor = (key: string) =>
      evaluated.filter(
        ({ fruit }) =>
          fruit.rdvs.some((rdv) => rdv.date_rdv === key) ||
          (fruit.date_rencontre ?? "") === key,
      ).length;
    return {
      today: countFor(toDateKey(now)),
      tomorrow: countFor(toDateKey(addDays(now, 1))),
      after: countFor(toDateKey(addDays(now, 2))),
      all: evaluated.length,
    };
  }, [evaluated, now]);

  /** Apporteurs connus (liste déroulante du filtre). */
  const apporteurs = useMemo(() => {
    const names = new Set<string>();
    for (const { fruit } of evaluated) {
      const name = (fruit.owner_nom || "").trim();
      if (name) names.add(name);
    }
    return [...names].sort((a, b) => a.localeCompare(b, "fr"));
  }, [evaluated]);

  const todayKey = toDateKey(now);

  /** Date affichée : date choisie, sinon la date de l'onglet rapide. */
  const tabDate =
    tab === "today"
      ? todayKey
      : tab === "tomorrow"
        ? toDateKey(addDays(now, 1))
        : tab === "after"
          ? toDateKey(addDays(now, 2))
          : null;
  const shownDate = pickedDate ?? tabDate ?? todayKey;
  const dateView = pickedDate !== null || tab !== "all";

  /** Fruits qui ont un RDV ce jour-là ou qui ont été rencontrés ce jour-là. */
  const dayRows = useMemo(
    () =>
      evaluated.filter(
        ({ fruit }) =>
          fruit.rdvs.some((rdv) => rdv.date_rdv === shownDate) ||
          (fruit.date_rencontre ?? "") === shownDate,
      ),
    [evaluated, shownDate],
  );

  const list = useMemo(
    () => (dateView ? dayRows : evaluated),
    [dateView, dayRows, evaluated],
  );

  const searchKey = normalize(search.trim());

  /** Un RDV validé (fiche info + détails + confirmation) existe à cette date. */
  function fixedOn(fruit: Fruit, dateKey: string): boolean {
    return fruit.rdvs.some((rdv) => rdv.date_rdv === dateKey && isFixe(fruit, rdv));
  }

  /** Date de référence du statut « fixé » : la date affichée si elle est ciblée. */
  const focusDate = dateFilter === "all" && !dateView ? null : shownDate;
  const showGroups = dateView && dateFilter === "all";

  const isFixed = (fruit: Fruit): boolean =>
    focusDate ? fixedOn(fruit, focusDate) : isFixe(fruit, nextRdv(fruit));

  /** Un filtre de date ciblée parcourt tous les fruits, pas seulement ceux du jour. */
  const baseList = dateFilter === "all" ? list : evaluated;

  const visible = baseList.filter(({ fruit }) => {
    if (owner === "mine" && (!profile || fruit.owner_id !== profile.id)) return false;
    if (dateFilter === "fixed" && !fixedOn(fruit, shownDate)) return false;
    if (dateFilter === "unfixed" && fixedOn(fruit, shownDate)) return false;
    if (fixFilter === "fixed" && !isFixed(fruit)) return false;
    if (fixFilter === "unfixed" && isFixed(fruit)) return false;
    if (apporteur !== "all" && (fruit.owner_nom || "").trim() !== apporteur) return false;
    if (harvestDate) {
      // Date de récolte : date de rencontre, sinon date d'ajout de la fiche.
      const recolte = fruit.date_rencontre || fruit.created_at.slice(0, 10);
      if (recolte !== harvestDate) return false;
    }
    if (!searchKey) return true;
    return [
      fruit.vrai_nom,
      fruit.nom_symbolique,
      fruit.owner_nom,
      fruit.parrain_nom,
      fruit.genre,
    ].some((value) => normalize(value ?? "").includes(searchKey));
  });

  const fixedCount = visible.filter(({ fruit }) => isFixed(fruit)).length;
  const unfixedCount = visible.length - fixedCount;

  /** Total par apporteur, affiché dès qu'un apporteur ou une recherche est actif. */
  const ownerCounts: [string, number][] = (() => {
    if (!searchKey && apporteur === "all") return [];
    const map = new Map<string, number>();
    for (const { fruit } of visible) {
      const name = (fruit.owner_nom || "").trim() || "Sans nom";
      map.set(name, (map.get(name) ?? 0) + 1);
    }
    return [...map.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"),
    );
  })();

  const filteredOut = baseList.length > 0 && visible.length === 0;

  const activeFilters =
    (searchKey ? 1 : 0) +
    (owner === "mine" ? 1 : 0) +
    (fixFilter !== "all" ? 1 : 0) +
    (dateFilter !== "all" ? 1 : 0) +
    (apporteur !== "all" ? 1 : 0) +
    (harvestDate ? 1 : 0);

  /** Retour à la vue complète : tous les fruits, aucune condition. */
  function resetFilters() {
    setSearch("");
    setOwner("all");
    setFixFilter("all");
    setDateFilter("all");
    setApporteur("all");
    setHarvestDate("");
    setPickedDate(null);
    setTab("all");
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function selectTab(next: Tab) {
    setTab(next);
    setPickedDate(null);
  }

  function shiftDate(days: number) {
    setPickedDate(toDateKey(addDays(new Date(`${shownDate}T12:00:00`), days)));
  }

  /** Résultat de la date affichée : présence validée, sinon en attente ou ratée. */
  function dayOutcome(fruit: Fruit): "done" | "pending" {
    const rdvDuJour = fruit.rdvs.find((r) => r.date_rdv === shownDate);
    if (rdvDuJour) return rdvDuJour.statut_presence === "Réalisé" ? "done" : "pending";
    return (fruit.date_rencontre ?? "") === shownDate ? "done" : "pending";
  }

  const doneRows = dateView ? visible.filter((row) => dayOutcome(row.fruit) === "done") : [];
  const pendingRows = dateView
    ? visible.filter((row) => dayOutcome(row.fruit) !== "done")
    : [];

  function card({ fruit, ev }: { fruit: Fruit; ev: Evaluation }) {
    const focusRdv = dateView
      ? (fruit.rdvs.find((r) => r.date_rdv === shownDate) ?? null)
      : null;
    return (
      <FruitCard
        key={fruit.id}
        fruit={fruit}
        evaluation={ev}
        focusRdv={focusRdv}
        isAdmin={Boolean(isAdmin)}
        onToggle={(flag, value) => handleToggle(fruit, flag, value)}
        onSetLevel={(niveau) => void setLevel(fruit.id, niveau)}
        onConfirm={(rdvRdv, value) => void updateRdv(rdvRdv.id, { est_confirme: value })}
        onPresence={(rdvRdv, presence) => handlePresence(rdvRdv, presence)}
        onAddRdv={() => setModal({ type: "rdv", fruitId: fruit.id })}
        onDelete={() => setModal({ type: "delete", fruitId: fruit.id })}
      />
    );
  }

  async function copyProgramme() {
    if (!visible.length) {
      setToast("Aucun fruit à copier pour cette date.");
      return;
    }
    const text = buildProgramme(visible, shownDate);
    try {
      await navigator.clipboard.writeText(text);
      setToast("Programme copié !");
    } catch {
      setToast("Copie impossible : autorisez le presse-papiers.");
    }
  }

  const alerts = useMemo(() => {
    const needFix: AlertItem[] = [];
    const urgent: AlertItem[] = [];
    const ready: AlertItem[] = [];
    for (const { fruit, ev } of evaluated) {
      if (ev.statut === "Need to fix") {
        needFix.push({
          id: fruit.id,
          name: fruit.nom_symbolique,
          detail: needFixDetail(ev),
        });
      }
      if (
        ev.statut === "En attente" &&
        ev.hoursLeft !== null &&
        ev.hoursLeft <= 24 &&
        ev.deadline
      ) {
        urgent.push({
          id: fruit.id,
          name: fruit.nom_symbolique,
          detail: `avant ${formatDeadline(ev.deadline)} · ${formatHoursLeft(ev.hoursLeft)} · ${missingText(ev)}`,
        });
      }
      if (ev.statut === "Prêt à rentrer") {
        ready.push({
          id: fruit.id,
          name: fruit.nom_symbolique,
          detail: "niveau 5 atteint — clôture possible",
        });
      }
    }
    return { needFix, urgent, ready };
  }, [evaluated]);

  const alertCount = alerts.needFix.length + alerts.urgent.length + alerts.ready.length;

  function handleToggle(fruit: Fruit, flag: FruitFlag, value: boolean) {
    if (flag === "fiche_info_validee" && !isAdmin) return;
    void toggleFlag(fruit.id, flag, value);
  }

  function handlePresence(rdv: Rdv, presence: Presence) {
    if (presence === "Raté") {
      setModal({ type: "missed", fruitId: rdv.fruit_id, rdvId: rdv.id });
      return;
    }
    void updateRdv(rdv.id, {
      statut_presence: presence,
      ...(presence === "Réalisé" ? { est_confirme: true } : {}),
    });
  }

  const modalFruit: Fruit | null =
    modal && modal.type !== "new"
      ? (fruits.find((f) => f.id === modal.fruitId) ?? null)
      : null;

  const missedRdv: Rdv | null =
    modal?.type === "missed"
      ? (modalFruit?.rdvs.find((r) => r.id === modal.rdvId) ?? null)
      : null;

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
          <Logo className="h-9 w-9" />
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-black leading-tight tracking-tight text-slate-900">
              Fruit
            </h1>
            <p className="truncate text-[11px] text-slate-500">
              {profile?.full_name} · {isAdmin ? "Administrateur" : "Utilisateur"}
            </p>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setTeamOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
              aria-label="Équipe / Admins"
            >
              <Icon name="shield" className="h-4 w-4" />
              <span className="hidden sm:inline">Équipe</span>
            </button>
          ) : null}
          {mode === "demo" ? (
            <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 sm:inline">
              DÉMO
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setModal({ type: "new" })}
            className="hidden items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700 lg:inline-flex"
          >
            <Icon name="plus" className="h-4 w-4" />
            Nouveau fruit
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Compte et réglages"
          >
            <Icon name="settings" className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-4 lg:pb-10">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
              <span className="capitalize">{LONG_DATE.format(now)}</span>
            </p>
            <h2 className="text-xl font-black tracking-tight text-slate-900">
              Bonjour {profile?.full_name.split(" ")[0] ?? ""}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200 lg:hidden"
          >
            Mon compte
          </button>
        </div>

        {alertCount > 0 ? (
          <section className="card-shadow mb-4 rounded-2xl bg-white p-3 ring-1 ring-slate-200/70">
            <div className="mb-2 flex items-center gap-2">
              <Icon name="alert" className="h-4 w-4 text-amber-500" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                À traiter maintenant
              </h3>
              <span className="ml-auto rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                {alertCount}
              </span>
            </div>
            <div className="space-y-2">
              <AlertSection tone="red" icon="alert" title="Need to fix" items={alerts.needFix} />
              <AlertSection
                tone="amber"
                icon="clock"
                title="Confirmations / validations à venir"
                items={alerts.urgent}
              />
              <AlertSection
                tone="violet"
                icon="sparkle"
                title="Niveau atteint — est rentré"
                items={alerts.ready}
              />
            </div>
          </section>
        ) : (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800">
            <Icon name="check" className="h-4 w-4" />
            Tout est à jour — aucune alerte en cours.
          </div>
        )}

        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, apporteur, genre (Homme / Femme)…"
              aria-label="Rechercher par nom, apporteur ou genre"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-sm text-slate-700 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Effacer la recherche"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ring-1 transition",
              activeFilters > 0
                ? "bg-slate-900 text-white ring-slate-900"
                : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50",
            )}
          >
            <Icon name="filter" className="h-4 w-4" />
            Filtres
            {activeFilters > 0 ? (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                {activeFilters}
              </span>
            ) : null}
          </button>
          <div className="flex shrink-0 rounded-xl bg-white p-0.5 ring-1 ring-slate-200">
            {([
              { key: "all", label: "Tous" },
              { key: "mine", label: "Mes ajouts" },
            ] as const).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setOwner(option.key)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition",
                  owner === option.key
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-50",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {filtersOpen ? (
          <div className="card-shadow mb-3 space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200/70">
            <Segmented
              label="Statut de fixation"
              value={fixFilter}
              options={FIX_OPTIONS}
              onChange={setFixFilter}
            />
            <Segmented
              label={`Date ciblée · ${formatDate(shownDate)}`}
              value={dateFilter}
              options={DATE_OPTIONS}
              onChange={setDateFilter}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Apporteur / propriétaire
                </span>
                <select
                  value={apporteur}
                  onChange={(e) => setApporteur(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  <option value="all">Tous les apporteurs</option>
                  {apporteurs.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Date de récolte / rencontre
                </span>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-400">
              La date de récolte utilise la date de rencontre, sinon la date d&apos;ajout de la
              fiche.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800"
            >
              <Icon name="refresh" className="h-3.5 w-3.5" />
              Réinitialiser les filtres
            </button>
          </div>
        ) : null}

        <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
          {TABS.map((t) => {
            const active = pickedDate === null && tab === t.key;
            const count = counts[t.key];
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => selectTab(t.key)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition",
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
                )}
              >
                {t.label}
                <span
                  className={cn(
                    "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]",
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="card-shadow mb-3 rounded-2xl bg-white p-2 ring-1 ring-slate-200/70">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              aria-label="Jour précédent"
              className="shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <Icon name="chevron" className="h-4 w-4 rotate-90" />
            </button>
            <input
              type="date"
              value={shownDate}
              onChange={(e) => setPickedDate(e.target.value || null)}
              aria-label="Choisir une date"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <button
              type="button"
              onClick={() => shiftDate(1)}
              aria-label="Jour suivant"
              className="shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <Icon name="chevron" className="h-4 w-4 -rotate-90" />
            </button>
            <button
              type="button"
              onClick={() => setPickedDate(todayKey)}
              className={cn(
                "shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-bold transition",
                shownDate === todayKey
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              Aujourd&apos;hui
            </button>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
            <p className="text-[11px] font-bold capitalize text-slate-500">
              {formatDateLong(shownDate)}
            </p>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
              {dayRows.length} fruit{dayRows.length > 1 ? "s" : ""}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => void copyProgramme()}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
              >
                <Icon name="copy" className="h-3.5 w-3.5" />
                Copier le programme
              </button>
              {pickedDate ? (
                <button
                  type="button"
                  onClick={() => setPickedDate(null)}
                  className="rounded-lg px-2 py-1 text-[11px] font-bold text-brand-600 transition hover:bg-brand-50"
                >
                  Revenir aux raccourcis
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mb-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-sm font-black text-slate-900">
              {visible.length} fruit{visible.length > 1 ? "s" : ""} trouvé
              {visible.length > 1 ? "s" : ""}
            </span>
            <span className="text-xs font-semibold text-emerald-700">
              {fixedCount} fixé{fixedCount > 1 ? "s" : ""}
            </span>
            <span className="text-xs font-semibold text-amber-700">
              {unfixedCount} non fixé{unfixedCount > 1 ? "s" : ""}
            </span>
            {activeFilters > 0 || pickedDate ? (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
              >
                <Icon name="refresh" className="h-3.5 w-3.5" />
                Réinitialiser
              </button>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {focusDate
              ? `« Fixé » évalué à la date du ${formatDate(focusDate)}.`
              : "« Fixé » évalué sur le prochain RDV de chaque fruit."}
          </p>
          {ownerCounts.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ownerCounts.map(([name, count]) => (
                <span
                  key={name}
                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
                >
                  {name} · {count}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-3">
          {visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon name={filteredOut ? "search" : "calendar"} className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-700">
                {filteredOut
                  ? "Aucun fruit ne correspond"
                  : pickedDate
                    ? "Aucun fruit à cette date"
                    : tab === "all"
                      ? "Aucun fruit enregistré"
                      : "Aucun RDV sur ce créneau"}
              </p>
              <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500">
                {filteredOut
                  ? "Changez le texte recherché ou retirez un filtre pour élargir la liste."
                  : pickedDate
                    ? "Aucun rendez-vous ni rencontre prévu ce jour-là. Choisissez une autre date."
                    : tab === "all"
                      ? "Ajoutez votre premier fruit avec le bouton + pour démarrer le suivi."
                      : "Consultez l'onglet « Tous » ou planifiez un nouveau rendez-vous."}
              </p>
              {filteredOut ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                >
                  <Icon name="refresh" className="h-3.5 w-3.5" />
                  Réinitialiser les filtres
                </button>
              ) : pickedDate || tab !== "all" ? (
                <button
                  type="button"
                  onClick={() => selectTab("all")}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                >
                  Voir tous les fruits
                  <Icon name="arrow" className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setModal({ type: "new" })}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  Ajouter un fruit
                </button>
              )}
            </div>
          ) : showGroups ? (
            <>
              <DayGroup
                tone="emerald"
                icon="check"
                title="Ont eu l'événement (validés)"
                hint="Personne n'a encore validé sa présence à cette date."
                rows={doneRows}
                render={card}
              />
              <DayGroup
                tone="slate"
                icon="clock"
                title="Ne l'ont pas eu (en attente ou ratés)"
                hint="Tout le monde a eu l'événement à cette date."
                rows={pendingRows}
                render={card}
              />
            </>
          ) : (
            visible.map(card)
          )}
        </div>

        <p className="mt-6 text-center text-[10px] leading-relaxed text-slate-400">
          Confirmation à cocher le jour du RDV, avant 11h00. Aucun statut ne change tout seul :
          vous validez la présence ou vous marquez le RDV raté avec un motif.
        </p>
      </main>

      <button
        type="button"
        onClick={() => setModal({ type: "new" })}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-xl shadow-brand-600/35 transition active:scale-95 lg:hidden"
        aria-label="Ajouter un fruit"
      >
        <Icon name="plus" className="h-6 w-6" />
      </button>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="pb-safe mx-auto flex max-w-md items-stretch justify-around px-2 pt-1">
          <button
            type="button"
            onClick={() => selectTab("today")}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 rounded-lg py-2 text-[10px] font-bold",
              !pickedDate && tab === "today" ? "text-brand-600" : "text-slate-400",
            )}
          >
            <Icon name="clock" className="h-5 w-5" />
            Aujourd&apos;hui
          </button>
          <button
            type="button"
            onClick={() => selectTab("all")}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 rounded-lg py-2 text-[10px] font-bold",
              !pickedDate && tab === "all" ? "text-brand-600" : "text-slate-400",
            )}
          >
            <Icon name="calendar" className="h-5 w-5" />
            Tous
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-2 text-[10px] font-bold text-slate-400"
          >
            <Icon name="user" className="h-5 w-5" />
            Compte
          </button>
        </div>
      </nav>

      {modal?.type === "new" ? (
        <NewFruitModal
          eventTypes={eventTypes}
          onClose={() => setModal(null)}
          onSave={addFruit}
        />
      ) : null}

      {modal?.type === "missed" && modalFruit && missedRdv ? (
        <MissedRdvModal
          fruit={modalFruit}
          rdv={missedRdv}
          onClose={() => setModal(null)}
          onSave={async (note) => {
            await updateRdv(missedRdv.id, {
              statut_presence: "Raté",
              ...(note ? { note } : {}),
            });
            setModal({ type: "rdv", fruitId: modalFruit.id });
          }}
        />
      ) : null}

      {modal?.type === "rdv" && modalFruit ? (
        <NewRdvModal
          fruit={modalFruit}
          eventTypes={eventTypes}
          onClose={() => setModal(null)}
          onSave={(input: NewRdvInput) => addRdv(modalFruit, input)}
        />
      ) : null}

      {modal?.type === "delete" && modalFruit ? (
        <DeleteFruitModal
          fruit={modalFruit}
          onClose={() => setModal(null)}
          onConfirm={() => deleteFruit(modalFruit.id)}
        />
      ) : null}

      {settingsOpen ? <SettingsModal onClose={() => setSettingsOpen(false)} /> : null}

      {teamOpen && isAdmin ? <TeamModal onClose={() => setTeamOpen(false)} /> : null}

      {toast ? (
        <div className="fixed inset-x-0 bottom-24 z-[65] flex justify-center px-4">
          <div className="animate-pop rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xl">
            {toast}
          </div>
        </div>
      ) : null}

      {busy ? (
        <div className="fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden bg-brand-100">
          <div className="h-full w-1/2 animate-pulse bg-brand-600" />
        </div>
      ) : null}
    </div>
  );
}
