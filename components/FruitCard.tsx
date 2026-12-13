"use client";

import { useState } from "react";
import type { Fruit, Presence, Rdv } from "@/lib/types";
import {
  MISSING_LABELS,
  formatDate,
  formatDateLong,
  formatDeadline,
  formatHoursLeft,
  formatTime,
  rdvDateTime,
  sortRdvs,
  type Evaluation,
} from "@/lib/status";
import { GenderBadge, StatusPill, cn } from "./ui";
import Icon from "./icons";
import type { FruitFlag } from "./AppProvider";

function rdvLabel(n: number): string {
  return n === 1 ? "1er RDV" : `${n}e RDV`;
}

function presenceClasses(presence: Presence): string {
  if (presence === "Réalisé") return "bg-emerald-100 text-emerald-700";
  if (presence === "Raté") return "bg-red-100 text-red-700";
  return "bg-slate-100 text-slate-600";
}

function CheckChip({
  label,
  active,
  onClick,
  disabled,
  locked,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  locked?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || locked}
      title={locked ? "Validation réservée à l'administrateur" : undefined}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition",
        active
          ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
        (disabled || locked) && "cursor-not-allowed opacity-45",
      )}
    >
      {locked ? (
        <Icon name="lock" className="h-3.5 w-3.5" />
      ) : active ? (
        <Icon name="check" className="h-3.5 w-3.5" />
      ) : (
        <span className="h-3.5 w-3.5 rounded-full border border-current opacity-40" />
      )}
      {label}
    </button>
  );
}

export interface FruitCardProps {
  fruit: Fruit;
  evaluation: Evaluation;
  /** RDV de la date affichée (vue par date). */
  focusRdv?: Rdv | null;
  isAdmin: boolean;
  onToggle: (flag: FruitFlag, value: boolean) => void;
  onSetLevel: (niveau: number) => void;
  onConfirm: (rdv: Rdv, value: boolean) => void;
  onPresence: (rdv: Rdv, presence: Presence) => void;
  onAddRdv: () => void;
  onDelete: () => void;
}

export default function FruitCard({
  fruit,
  evaluation,
  focusRdv,
  isAdmin,
  onToggle,
  onSetLevel,
  onConfirm,
  onPresence,
  onAddRdv,
  onDelete,
}: FruitCardProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const ev = evaluation;
  const next = ev.nextRdv;
  // Vue par date : la carte montre le RDV de la date choisie, sinon le prochain.
  const rdv = focusRdv ?? next;
  const history = sortRdvs(fruit.rdvs).reverse();
  const missingChips = ev.missing.filter((m) => m !== "confirmation");

  const ring =
    ev.statut === "Need to fix"
      ? "ring-red-200"
      : ev.statut === "Fixé"
        ? "ring-emerald-200"
        : ev.statut === "Prêt à rentrer"
          ? "ring-violet-200"
          : "ring-slate-200/80";

  const avatarTone =
    fruit.genre === "Homme"
      ? "from-sky-500 to-indigo-500"
      : "from-pink-500 to-rose-500";

  return (
    <article className={cn("card-shadow rounded-2xl bg-white p-4 ring-1", ring)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-base font-black text-white",
              avatarTone,
            )}
          >
            {fruit.nom_symbolique.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold leading-tight text-slate-900">
              {fruit.nom_symbolique}
            </h3>
            <p className="truncate text-sm text-slate-500">{fruit.vrai_nom}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <StatusPill statut={ev.statut} />
          <GenderBadge genre={fruit.genre} />
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Parrain&nbsp;:{" "}
        <span className="font-semibold text-slate-700">{fruit.parrain_nom || "—"}</span>
        <span className="mx-1 text-slate-300">·</span>
        {fruit.date_rencontre ? (
          <>
            Rencontré le{" "}
            <span className="font-semibold text-slate-700">
              {formatDate(fruit.date_rencontre)}
            </span>
            {fruit.heure_rencontre ? ` à ${formatTime(fruit.heure_rencontre)}` : null}
          </>
        ) : (
          <>Ajouté le {formatDate(fruit.created_at.slice(0, 10))}</>
        )}
        {fruit.owner_nom ? (
          <>
            <span className="mx-1 text-slate-300">·</span>
            par {fruit.owner_nom}
          </>
        ) : null}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onSetLevel(n)}
              aria-label={`Définir le niveau ${n}`}
              className={cn(
                "h-2.5 w-5 rounded-full transition",
                n <= fruit.niveau
                  ? fruit.niveau >= 5
                    ? "bg-violet-500"
                    : "bg-emerald-500"
                  : "bg-slate-200 hover:bg-slate-300",
              )}
            />
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500">
          Niveau {fruit.niveau}/5
        </span>
        {ev.levelDone ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-700 ring-1 ring-violet-200">
            <Icon name="sparkle" className="h-3 w-3" />
            Niveau atteint · est rentré
          </span>
        ) : null}
      </div>

      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
            {rdv ? rdvLabel(rdv.numero_rdv) : "Prochain rendez-vous"}
          </span>
          {rdv ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                presenceClasses(rdv.statut_presence),
              )}
            >
              {rdv.statut_presence}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">Aucun créneau</span>
          )}
        </div>

        {rdv ? (
          <>
            <p className="mt-1 text-sm font-bold capitalize text-slate-900">
              {formatDateLong(rdv.date_rdv)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" className="h-3.5 w-3.5 text-slate-400" />
                {formatTime(rdv.heure_rdv)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon name="pin" className="h-3.5 w-3.5 text-slate-400" />
                {rdv.lieu || "Lieu à préciser"}
              </span>
              <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-600 ring-1 ring-slate-200">
                {rdv.type_evenement || "Type à préciser"}
              </span>
            </div>

            {ev.statut === "En attente" && ev.deadline && rdv.id === next?.id ? (
              <p className="mt-2 text-xs font-semibold text-amber-700">
                Confirmation à cocher avant {formatDeadline(ev.deadline)} ·{" "}
                {formatHoursLeft(ev.hoursLeft ?? 0)}
              </p>
            ) : null}

            {rdv.statut_presence === "Raté" ? (
              <p className="mt-2 text-xs font-semibold text-red-600">
                RDV raté — ajoutez un nouveau créneau pour refixer.
              </p>
            ) : null}

            {rdv.statut_presence === "À venir" ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onPresence(rdv, "Réalisé")}
                  className="rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                >
                  Marquer validé
                </button>
                <button
                  type="button"
                  onClick={() => onPresence(rdv, "Raté")}
                  className="rounded-md bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-100"
                >
                  RDV raté
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <p className="mt-1 text-xs text-slate-500">
            Planifiez le 1<sup>er</sup> RDV pour démarrer le suivi des validations.
          </p>
        )}

        {missingChips.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {missingChips.map((m) => (
              <span
                key={m}
                className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200"
              >
                {MISSING_LABELS[m]}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <CheckChip
          label="Fiche"
          active={fruit.fiche_remplie}
          onClick={() => onToggle("fiche_remplie", !fruit.fiche_remplie)}
        />
        <CheckChip
          label="GS"
          active={fruit.gs_rempli}
          onClick={() => onToggle("gs_rempli", !fruit.gs_rempli)}
        />
        <CheckChip
          label="Fiche info"
          active={fruit.fiche_info_validee}
          locked={!isAdmin}
          onClick={() => onToggle("fiche_info_validee", !fruit.fiche_info_validee)}
        />
        <CheckChip
          label={next?.est_confirme ? "Confirmé" : "Confirmer"}
          active={next?.est_confirme ?? false}
          disabled={!next}
          onClick={() => {
            if (next) onConfirm(next, !next.est_confirme);
          }}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onAddRdv}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          {fruit.rdvs.length ? "Ajouter un RDV" : "Planifier un RDV"}
        </button>
        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100"
        >
          Historique ({fruit.rdvs.length})
          <Icon
            name="chevron"
            className={cn("h-3.5 w-3.5 transition-transform", historyOpen && "rotate-180")}
          />
        </button>
        <span className="flex-1" />
        {isAdmin ? (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          >
            <Icon name="trash" className="h-3.5 w-3.5" />
            Clôturer / Supprimer
          </button>
        ) : null}
      </div>

      {historyOpen ? (
        <div className="mt-2 space-y-1.5">
          {history.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Aucun rendez-vous enregistré.
            </p>
          ) : (
            history.map((r) => (
              <div
                key={r.id}
                className="rounded-lg bg-white px-2.5 py-2 ring-1 ring-slate-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    {rdvLabel(r.numero_rdv)} · {formatDate(r.date_rdv)} {formatTime(r.heure_rdv)}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      presenceClasses(r.statut_presence),
                    )}
                  >
                    {r.statut_presence}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {r.lieu || "Lieu à préciser"} · {r.type_evenement || "Type à préciser"} ·{" "}
                  {r.est_confirme ? "confirmé" : "non confirmé"}
                </p>
                {r.note ? (
                  <p className="mt-1 rounded bg-red-50 px-1.5 py-1 text-[11px] font-medium text-red-700">
                    Motif : {r.note}
                  </p>
                ) : null}
                <div className="mt-1 flex flex-wrap gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onConfirm(r, !r.est_confirme)}
                    className="text-brand-600 hover:underline"
                  >
                    {r.est_confirme ? "Retirer la confirmation" : "Confirmer"}
                  </button>
                  {r.statut_presence !== "Réalisé" ? (
                    <button
                      type="button"
                      onClick={() => onPresence(r, "Réalisé")}
                      className="text-emerald-600 hover:underline"
                    >
                      Réalisé
                    </button>
                  ) : null}
                  {r.statut_presence !== "Raté" ? (
                    <button
                      type="button"
                      onClick={() => onPresence(r, "Raté")}
                      className="text-red-500 hover:underline"
                    >
                      Raté
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {rdv ? (
        <p className="mt-2 text-[10px] text-slate-400">
          Créneau du {formatDate(rdv.date_rdv)} à {formatTime(rdv.heure_rdv)} —{" "}
          {rdvDateTime(rdv).getTime() < Date.now() ? "passé" : "à venir"}
        </p>
      ) : null}
    </article>
  );
}
