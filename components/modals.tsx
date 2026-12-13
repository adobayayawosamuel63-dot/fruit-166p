"use client";

import { useState, type FormEvent } from "react";
import type {
  Fruit,
  Genre,
  NewFruitInput,
  NewRdvInput,
  Profile,
  Rdv,
  Role,
} from "@/lib/types";
import {
  confirmDeadline,
  formatDate,
  formatDeadline,
  formatTime,
  toDateKey,
} from "@/lib/status";
import { useApp } from "./AppProvider";
import { Field, Modal, Spinner, cn, inputClass } from "./ui";
import Icon from "./icons";

function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const DEFAULT_EVENT_TYPES = ["M'anam", "Fête"];

/**
 * Champ « Type d'événement » : saisie libre, avec les types habituels en suggestion.
 */
function EventTypeField({
  id,
  label,
  value,
  onChange,
  options,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  required?: boolean;
}) {
  return (
    <Field label={label} hint="Choisissez une suggestion ou tapez un nom libre.">
      <input
        className={inputClass}
        type="text"
        list={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ex. M'anam, Baptême…"
        autoComplete="off"
        required={required}
      />
      <datalist id={id}>
        {options.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </Field>
  );
}

export function NewFruitModal({
  eventTypes,
  onClose,
  onSave,
}: {
  eventTypes: string[];
  onClose: () => void;
  onSave: (input: NewFruitInput) => Promise<boolean>;
}) {
  const types = eventTypes.length ? eventTypes : DEFAULT_EVENT_TYPES;
  const [vraiNom, setVraiNom] = useState("");
  const [nomSymbolique, setNomSymbolique] = useState("");
  const [genre, setGenre] = useState<Genre>("Homme");
  const [parrain, setParrain] = useState("");
  const [dateRencontre, setDateRencontre] = useState(() => toDateKey(new Date()));
  const [heureRencontre, setHeureRencontre] = useState(nowTime);
  const [withRdv, setWithRdv] = useState(true);
  const [rdvDate, setRdvDate] = useState(() => toDateKey(new Date()));
  const [rdvHeure, setRdvHeure] = useState("18:00");
  const [rdvLieu, setRdvLieu] = useState("");
  const [rdvType, setRdvType] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rdvDeadline =
    withRdv && rdvDate && rdvHeure
      ? confirmDeadline({ date_rdv: rdvDate, heure_rdv: rdvHeure })
      : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!vraiNom.trim() || !nomSymbolique.trim() || !parrain.trim()) {
      setError("Le vrai nom, le nom symbolique et le parrain sont obligatoires.");
      return;
    }
    if (!dateRencontre || !heureRencontre) {
      setError("Indiquez la date et l'heure de rencontre.");
      return;
    }
    if (withRdv && (!rdvDate || !rdvHeure || !rdvLieu.trim() || !rdvType.trim())) {
      setError(
        "Complétez la date, l'heure, le lieu et le type du prochain rendez-vous, ou désactivez cette section.",
      );
      return;
    }
    setSaving(true);
    const input: NewFruitInput = {
      vrai_nom: vraiNom.trim(),
      nom_symbolique: nomSymbolique.trim(),
      genre,
      parrain_nom: parrain.trim(),
      date_rencontre: dateRencontre,
      heure_rencontre: heureRencontre,
    };
    if (withRdv) {
      input.rdv = {
        date_rdv: rdvDate,
        heure_rdv: rdvHeure,
        lieu: rdvLieu.trim(),
        type_evenement: rdvType.trim(),
      };
    }
    const ok = await onSave(input);
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouveau fruit"
      subtitle="Fiche d'identité du fruit"
      footer={
        <button
          type="submit"
          form="new-fruit-form"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {saving ? <Spinner className="h-4 w-4" /> : <Icon name="plus" className="h-4 w-4" />}
          Enregistrer le fruit
        </button>
      }
    >
      <form id="new-fruit-form" onSubmit={submit} className="space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-brand-600">
          Fiche d&apos;identité
        </p>
        <Field label="Vrai nom">
          <input
            className={inputClass}
            value={vraiNom}
            onChange={(e) => setVraiNom(e.target.value)}
            placeholder="Ex. Koffi Adjei"
            required
          />
        </Field>
        <Field label="Nom symbolique">
          <input
            className={inputClass}
            value={nomSymbolique}
            onChange={(e) => setNomSymbolique(e.target.value)}
            placeholder="Ex. Mangue"
            required
          />
        </Field>
        <Field label="Genre" hint="Affiché clairement (utile pour le fleuriste).">
          <div className="grid grid-cols-2 gap-2">
            {(["Homme", "Femme"] as Genre[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                  genre === g
                    ? g === "Homme"
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-pink-500 bg-pink-50 text-pink-700"
                    : "border-slate-200 bg-white text-slate-500",
                )}
              >
                {g}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Parrain / personne qui l'a amené">
          <input
            className={inputClass}
            value={parrain}
            onChange={(e) => setParrain(e.target.value)}
            placeholder="Ex. Ruth"
            required
          />
        </Field>

        <p className="pt-1 text-[11px] font-bold uppercase tracking-wide text-brand-600">
          Date et heure de rencontre
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Date de rencontre">
            <input
              className={inputClass}
              type="date"
              value={dateRencontre}
              onChange={(e) => setDateRencontre(e.target.value)}
              required
            />
          </Field>
          <Field label="Heure de rencontre">
            <input
              className={inputClass}
              type="time"
              value={heureRencontre}
              onChange={(e) => setHeureRencontre(e.target.value)}
              required
            />
          </Field>
        </div>

        <label className="flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-brand-800 ring-1 ring-brand-100">
          <input
            type="checkbox"
            checked={withRdv}
            onChange={(e) => setWithRdv(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
          />
          <span>Planifier le prochain rendez-vous maintenant</span>
        </label>

        {withRdv ? (
          <div className="space-y-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Prochain rendez-vous
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date">
                <input
                  className={inputClass}
                  type="date"
                  value={rdvDate}
                  onChange={(e) => setRdvDate(e.target.value)}
                  required
                />
              </Field>
              <Field label="Heure">
                <input
                  className={inputClass}
                  type="time"
                  value={rdvHeure}
                  onChange={(e) => setRdvHeure(e.target.value)}
                  required
                />
              </Field>
            </div>
            <Field label="Lieu">
              <input
                className={inputClass}
                value={rdvLieu}
                onChange={(e) => setRdvLieu(e.target.value)}
                placeholder="Ex. Salle Bethel"
                required
              />
            </Field>
            <EventTypeField
              id="new-fruit-event-types"
              label="Type d'événement"
              value={rdvType}
              onChange={setRdvType}
              options={types}
              required
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Échéance de confirmation : <strong>{formatDeadline(rdvDeadline)}</strong> (11h00 le
              jour du RDV).
            </p>
          </div>
        ) : null}

        {error ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : null}
      </form>
    </Modal>
  );
}

export function NewRdvModal({
  fruit,
  eventTypes,
  onClose,
  onSave,
}: {
  fruit: Fruit;
  eventTypes: string[];
  onClose: () => void;
  onSave: (input: NewRdvInput) => Promise<boolean>;
}) {
  const types = eventTypes.length ? eventTypes : DEFAULT_EVENT_TYPES;
  const [date, setDate] = useState(toDateKey(new Date()));
  const [heure, setHeure] = useState("18:00");
  const [lieu, setLieu] = useState("");
  const [type, setType] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextNumber = fruit.rdvs.reduce((max, r) => Math.max(max, r.numero_rdv), 0) + 1;
  const deadline =
    date && heure
      ? confirmDeadline({ date_rdv: date, heure_rdv: heure })
      : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!date || !heure || !lieu.trim() || !type.trim()) {
      setError("Date, heure, lieu et type d'événement sont obligatoires.");
      return;
    }
    setSaving(true);
    const ok = await onSave({
      date_rdv: date,
      heure_rdv: heure,
      lieu: lieu.trim(),
      type_evenement: type.trim(),
    });
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={nextNumber === 1 ? "Planifier le 1er RDV" : `Ajouter le ${nextNumber}e RDV`}
      subtitle={`${fruit.nom_symbolique} — ${fruit.vrai_nom}`}
      footer={
        <button
          type="submit"
          form="new-rdv-form"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {saving ? <Spinner className="h-4 w-4" /> : <Icon name="calendar" className="h-4 w-4" />}
          Enregistrer le rendez-vous
        </button>
      }
    >
      <form id="new-rdv-form" onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Date">
            <input
              className={inputClass}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Heure">
            <input
              className={inputClass}
              type="time"
              value={heure}
              onChange={(e) => setHeure(e.target.value)}
              required
            />
          </Field>
        </div>
        <Field label="Lieu">
          <input
            className={inputClass}
            value={lieu}
            onChange={(e) => setLieu(e.target.value)}
            placeholder="Ex. Salle Bethel"
            required
          />
        </Field>
        <EventTypeField
          id="new-rdv-event-types"
          label="Type d'événement"
          value={type}
          onChange={setType}
          options={types}
          required
        />

        <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800 ring-1 ring-amber-200">
          <p className="font-bold">Échéance de confirmation</p>
          <p className="mt-0.5">
            Confirmation à cocher le jour du RDV (<strong>{formatTime(heure)}</strong>), avant{" "}
            <strong>{formatDeadline(deadline)}</strong>. Le fruit passe en <strong>Fixé</strong>{" "}
            dès que la fiche info est validée, les détails du RDV renseignés et la présence
            confirmée.
          </p>
        </div>

        {error ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : null}
      </form>
    </Modal>
  );
}

const MISSED_MOTIFS = ["Empêchement", "Injoignable", "Reporté"];

export function MissedRdvModal({
  fruit,
  rdv,
  onClose,
  onSave,
}: {
  fruit: Fruit;
  rdv: Rdv;
  onClose: () => void;
  onSave: (note: string) => Promise<void>;
}) {
  const [motif, setMotif] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave(motif.trim());
    setSaving(false);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Marquer le RDV raté"
      subtitle={`${fruit.nom_symbolique} — ${fruit.vrai_nom}`}
      footer={
        <button
          type="submit"
          form="missed-rdv-form"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
        >
          {saving ? <Spinner className="h-4 w-4" /> : <Icon name="alert" className="h-4 w-4" />}
          Enregistrer et replanifier
        </button>
      }
    >
      <form id="missed-rdv-form" onSubmit={submit} className="space-y-3">
        <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600 ring-1 ring-slate-200">
          <p className="font-bold text-slate-700">
            {rdv.numero_rdv === 1 ? "1er RDV" : `${rdv.numero_rdv}e RDV`} ·{" "}
            {formatDate(rdv.date_rdv)} à {formatTime(rdv.heure_rdv)}
          </p>
          <p className="mt-0.5">
            {rdv.lieu || "Lieu à préciser"} · {rdv.type_evenement || "Type à préciser"}
          </p>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold text-slate-600">Motif rapide</p>
          <div className="flex flex-wrap gap-1.5">
            {MISSED_MOTIFS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMotif(motif === m ? "" : m)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                  motif === m
                    ? "border-red-500 bg-red-50 text-red-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <Field label="Motif détaillé (facultatif)">
          <input
            className={inputClass}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            placeholder="Ex. Empêchement de dernière minute"
          />
        </Field>

        <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-800 ring-1 ring-brand-100">
          La fenêtre « Nouveau RDV » s&apos;ouvre juste après pour replanifier ce fruit.
        </p>
      </form>
    </Modal>
  );
}

export function DeleteFruitModal({
  fruit,
  onClose,
  onConfirm,
}: {
  fruit: Fruit;
  onClose: () => void;
  onConfirm: () => Promise<boolean>;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [working, setWorking] = useState(false);

  async function remove() {
    setWorking(true);
    const ok = await onConfirm();
    setWorking(false);
    if (ok) onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={step === 1 ? "Clôturer le parcours" : "Confirmation finale"}
      subtitle={`${fruit.nom_symbolique} — ${fruit.vrai_nom}`}
    >
      {step === 1 ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-violet-50 p-3 text-violet-800 ring-1 ring-violet-200">
            <Icon name="sparkle" className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="text-sm leading-relaxed">
              {fruit.niveau >= 5
                ? "Ce fruit a atteint le niveau 5 : il est considéré comme rentré."
                : `Ce fruit est au niveau ${fruit.niveau}/5 et n'a pas encore atteint le palier final.`}
            </p>
          </div>
          <p className="text-sm text-slate-600">
            Confirmez-vous que <strong>{fruit.nom_symbolique}</strong> est rentré et que son
            parcours est terminé ? Cette action est réservée à l&apos;administrateur.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex-1 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-700"
            >
              Oui, continuer
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-red-50 p-3 text-red-700 ring-1 ring-red-200">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="text-sm leading-relaxed">
              Confirmation finale : la fiche, l&apos;historique complet des RDV et les validations
              de <strong>{fruit.nom_symbolique}</strong> seront <strong>définitivement supprimés</strong>{" "}
              de la base. Cette action est irréversible.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Retour
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={working}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {working ? <Spinner className="h-4 w-4" /> : <Icon name="trash" className="h-4 w-4" />}
              Supprimer définitivement
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function TeamModal({ onClose }: { onClose: () => void }) {
  const { team, profile, setRole, busy, mode } = useApp();
  const [pending, setPending] = useState<{ member: Profile; role: Role } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = [...team].sort((a, b) => {
    if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
    return a.full_name.localeCompare(b.full_name, "fr");
  });

  const promoting = pending?.role === "admin";

  async function apply() {
    if (!pending) return;
    setError(null);
    const ok = await setRole(pending.member.id, pending.role);
    if (ok) setPending(null);
    else setError("Le changement de rôle n'a pas pu être appliqué. Réessayez.");
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Équipe / Admins"
        subtitle={`${rows.length} compte${rows.length > 1 ? "s" : ""} inscrit${rows.length > 1 ? "s" : ""}`}
      >
        <div className="space-y-3">
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">
            Les administrateurs peuvent valider les fiches info, gérer les types d&apos;événements et
            clôturer les fruits. Un utilisateur promu reçoit ces accès dès son prochain
            rafraîchissement d&apos;écran.
          </p>
          {mode === "demo" ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800 ring-1 ring-amber-200">
              Mode démo : les coéquipiers fictifs ont pour mot de passe <strong>demo1234</strong>.
            </p>
          ) : null}

          <ul className="space-y-2">
            {rows.map((member) => {
              const self = member.id === profile?.id;
              const memberIsAdmin = member.role === "admin";
              return (
                <li
                  key={member.id}
                  className="rounded-xl border border-slate-200 bg-white p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white",
                        memberIsAdmin ? "bg-brand-600" : "bg-slate-400",
                      )}
                    >
                      {(member.full_name || "?").slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <span className="truncate">{member.full_name || "Sans nom"}</span>
                        {self ? (
                          <span className="shrink-0 rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Vous
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {member.email || "Email non renseigné"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
                        memberIsAdmin
                          ? "bg-brand-100 text-brand-700"
                          : "bg-slate-200 text-slate-600",
                      )}
                    >
                      {memberIsAdmin ? "Admin" : "Utilisateur"}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={self || busy}
                    onClick={() => {
                      setError(null);
                      setPending({ member, role: memberIsAdmin ? "user" : "admin" });
                    }}
                    className={cn(
                      "mt-2.5 w-full rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50",
                      self
                        ? "bg-slate-100 text-slate-500"
                        : memberIsAdmin
                          ? "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50"
                          : "bg-brand-600 text-white hover:bg-brand-700",
                    )}
                  >
                    {self
                      ? "Vous — rôle non modifiable"
                      : memberIsAdmin
                        ? "Rétrograder Utilisateur"
                        : "Promouvoir Admin"}
                  </button>
                </li>
              );
            })}
            {rows.length === 0 ? (
              <li className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                Aucun compte à afficher.
              </li>
            ) : null}
          </ul>
        </div>
      </Modal>

      {pending ? (
        <Modal
          open
          onClose={() => setPending(null)}
          title={promoting ? "Promouvoir administrateur" : "Rétrograder en utilisateur"}
          subtitle={pending.member.full_name}
        >
          <div className="space-y-4">
            <div
              className={cn(
                "flex items-start gap-3 rounded-xl p-3 text-sm leading-relaxed ring-1",
                promoting
                  ? "bg-brand-50 text-brand-800 ring-brand-200"
                  : "bg-amber-50 text-amber-900 ring-amber-200",
              )}
            >
              <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                {promoting ? (
                  <>
                    Confirmez-vous que <strong>{pending.member.full_name}</strong> devient
                    administrateur ? Cette personne pourra valider les fiches info, gérer les
                    événements et clôturer des fruits.
                  </>
                ) : (
                  <>
                    Confirmez-vous que <strong>{pending.member.full_name}</strong> redevient
                    utilisateur standard ? Cette personne perdra l&apos;accès aux validations, à la
                    gestion des événements et à la clôture.
                  </>
                )}
              </p>
            </div>
            {error ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={apply}
                disabled={busy}
                className={cn(
                  "flex-1 rounded-xl px-4 py-3 text-sm font-bold text-white transition disabled:opacity-60",
                  promoting ? "bg-brand-600 hover:bg-brand-700" : "bg-amber-600 hover:bg-amber-700",
                )}
              >
                {promoting ? "Promouvoir Admin" : "Rétrograder"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const {
    profile,
    mode,
    eventTypes,
    addEventType,
    removeEventType,
    signOut,
    resetDemo,
    busy,
  } = useApp();
  const [newType, setNewType] = useState("");
  const isAdmin = profile?.role === "admin";

  async function addType(e: FormEvent) {
    e.preventDefault();
    const name = newType.trim();
    if (!name) return;
    if (eventTypes.includes(name)) {
      setNewType("");
      return;
    }
    const ok = await addEventType(name);
    if (ok) setNewType("");
  }

  return (
    <Modal open onClose={onClose} title="Mon compte & réglages">
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-base font-bold text-white">
            {(profile?.full_name || "?").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{profile?.full_name}</p>
            <p className="truncate text-xs text-slate-500">{profile?.email ?? "—"}</p>
          </div>
          <span
            className={cn(
              "ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold",
              isAdmin ? "bg-brand-100 text-brand-700" : "bg-slate-200 text-slate-600",
            )}
          >
            {isAdmin ? "Admin" : "Utilisateur"}
          </span>
        </div>

        {isAdmin ? (
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Types d&apos;événements
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Réservé à l&apos;administrateur. Liste proposée lors de la création d&apos;un RDV.
            </p>
            <ul className="mt-2 space-y-1.5">
              {eventTypes.map((t) => (
                <li
                  key={t}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-slate-200"
                >
                  <span className="font-medium text-slate-700">{t}</span>
                  <button
                    type="button"
                    onClick={() => void removeEventType(t)}
                    disabled={busy || eventTypes.length <= 1}
                    className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                    aria-label={`Supprimer ${t}`}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            <form onSubmit={addType} className="mt-2 flex gap-2">
              <input
                className={inputClass}
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                placeholder="Ex. Baptême, M'anam…"
              />
              <button
                type="submit"
                disabled={busy}
                className="shrink-0 rounded-xl bg-brand-600 px-3 text-white transition hover:bg-brand-700 disabled:opacity-60"
                aria-label="Ajouter le type"
              >
                <Icon name="plus" className="h-5 w-5" />
              </button>
            </form>
          </section>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
            La validation de la fiche info et la clôture des fruits sont réservées à
            l&apos;administrateur.
          </p>
        )}

        <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
          <p>
            Stockage :{" "}
            <strong className="text-slate-700">
              {mode === "demo" ? "mode démo local (cet appareil)" : "Supabase"}
            </strong>
          </p>
          {mode === "demo" ? (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Réinitialiser la démo ? Tous les comptes et fruits locaux seront effacés.",
                  )
                ) {
                  resetDemo();
                  onClose();
                }
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:text-red-600"
            >
              <Icon name="refresh" className="h-3.5 w-3.5" />
              Réinitialiser la démo
            </button>
          ) : (
            <p className="mt-1 text-slate-400">Comptes et données synchronisés via Supabase.</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            void signOut();
            onClose();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50"
        >
          <Icon name="logout" className="h-4 w-4" />
          Se déconnecter
        </button>
      </div>
    </Modal>
  );
}
